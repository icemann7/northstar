#!/usr/bin/env node

/**
 * Download Fama-French Factor Data from Kenneth French's Data Library
 *
 * Downloads and parses:
 * - F-F_Research_Data_Factors (Mkt-RF, SMB, HML, RF)
 * - F-F_Research_Data_5_Factors_2x3 (+ RMW, CMA)
 * - F-F_Momentum_Factor (MOM)
 *
 * Source: https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html
 *
 * Usage:
 *   node scripts/downloadFactorData.js
 *   node scripts/downloadFactorData.js --daily    # Daily data (default)
 *   node scripts/downloadFactorData.js --monthly  # Monthly data
 */

import { createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync } from 'fs'
import { pipeline } from 'stream/promises'
import { createUnzip } from 'zlib'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import https from 'https'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// Configuration
const BASE_URL = 'https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/ftp'
const OUTPUT_DIR = join(__dirname, '..', 'public', 'data', 'factors')
const TEMP_DIR = join(__dirname, '..', '.temp')

// Data files to download
const FACTOR_FILES = {
  daily: {
    ff3: 'F-F_Research_Data_Factors_daily_CSV.zip',
    ff5: 'F-F_Research_Data_5_Factors_2x3_daily_CSV.zip',
    mom: 'F-F_Momentum_Factor_daily_CSV.zip'
  },
  monthly: {
    ff3: 'F-F_Research_Data_Factors_CSV.zip',
    ff5: 'F-F_Research_Data_5_Factors_2x3_CSV.zip',
    mom: 'F-F_Momentum_Factor_CSV.zip'
  }
}

/**
 * Download a file from URL
 */
function downloadFile(url, destPath) {
  return new Promise((resolve, reject) => {
    const file = createWriteStream(destPath)

    https.get(url, (response) => {
      if (response.statusCode === 302 || response.statusCode === 301) {
        // Follow redirect
        https.get(response.headers.location, (redirectResponse) => {
          redirectResponse.pipe(file)
          file.on('finish', () => {
            file.close()
            resolve()
          })
        }).on('error', reject)
      } else if (response.statusCode === 200) {
        response.pipe(file)
        file.on('finish', () => {
          file.close()
          resolve()
        })
      } else {
        reject(new Error(`HTTP ${response.statusCode}: ${url}`))
      }
    }).on('error', reject)
  })
}

/**
 * Extract ZIP file (simple implementation for single-file ZIPs)
 */
async function extractZip(zipPath, outputPath) {
  const AdmZip = (await import('adm-zip')).default
  const zip = new AdmZip(zipPath)
  const entries = zip.getEntries()

  for (const entry of entries) {
    if (entry.entryName.endsWith('.CSV') || entry.entryName.endsWith('.csv')) {
      const content = entry.getData().toString('utf8')
      writeFileSync(outputPath, content)
      return outputPath
    }
  }

  throw new Error(`No CSV found in ${zipPath}`)
}

/**
 * Parse Fama-French CSV format
 *
 * Format:
 * - Header rows with description (skip until numeric data)
 * - Date column (YYYYMMDD for daily, YYYYMM for monthly)
 * - Factor columns with returns in percentage (0.10 = 0.10%)
 */
function parseFactorCSV(csvContent, factorNames) {
  const lines = csvContent.split('\n')
  const data = []
  let headerFound = false
  let columnIndices = {}

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue

    // Skip annual data section (starts with years like "1927")
    if (trimmed.match(/^\s*\d{4}\s*,/) && trimmed.length < 50) {
      // This might be annual data header, skip
      if (headerFound) break // We've moved past daily/monthly data
    }

    // Look for header row - must be a CSV header line (contains commas and factor names)
    if (!headerFound) {
      const cleanLine = trimmed.replace(/\r/g, '')

      // Must contain a comma to be a CSV header
      if (!cleanLine.includes(',')) continue

      // Split by comma
      const headers = cleanLine.split(',').map(h => h.trim().toLowerCase().replace(/[^a-z0-9-]/g, ''))

      // Check if any header matches our factor names
      const matchedFactors = factorNames.filter(name => {
        const cleanName = name.toLowerCase().replace(/[^a-z0-9-]/g, '')
        return headers.some(h => h === cleanName || h === cleanName.replace('-', ''))
      })

      if (matchedFactors.length > 0) {
        // Found a valid header row
        const originalHeaders = cleanLine.split(',').map(h => h.trim())
        factorNames.forEach(name => {
          const idx = originalHeaders.findIndex(h => {
            const cleanH = h.toLowerCase().replace(/[^a-z0-9]/g, '')
            const cleanName = name.toLowerCase().replace(/[^a-z0-9]/g, '')
            return cleanH === cleanName
          })
          if (idx !== -1) columnIndices[name] = idx
        })
        headerFound = true
        continue
      }
      continue
    }

    // Parse data row - handle Windows line endings
    const cleanLine = trimmed.replace(/\r/g, '')
    const parts = cleanLine.split(',').map(p => p.trim())
    const dateStr = parts[0]

    // Validate date format (YYYYMMDD or YYYYMM)
    if (!dateStr.match(/^\d{6,8}$/)) continue

    // Parse date
    let date
    if (dateStr.length === 8) {
      // Daily: YYYYMMDD
      date = `${dateStr.slice(0, 4)}-${dateStr.slice(4, 6)}-${dateStr.slice(6, 8)}`
    } else if (dateStr.length === 6) {
      // Monthly: YYYYMM
      date = `${dateStr.slice(0, 4)}-${dateStr.slice(4, 6)}-01`
    } else {
      continue
    }

    // Extract factor values
    const row = { date }
    let hasValidData = false

    for (const [name, idx] of Object.entries(columnIndices)) {
      const value = parseFloat(parts[idx])
      if (!isNaN(value) && value !== -99.99 && value !== -999) {
        // Convert from percentage to decimal (0.10% -> 0.001)
        row[name] = value / 100
        hasValidData = true
      }
    }

    if (hasValidData) {
      data.push(row)
    }
  }

  return data
}

/**
 * Merge factor data from multiple files by date
 */
function mergeFactorData(ff3Data, ff5Data, momData) {
  const merged = new Map()

  // Add FF3 data
  for (const row of ff3Data) {
    merged.set(row.date, { ...row })
  }

  // Merge FF5 data (adds RMW, CMA)
  for (const row of ff5Data) {
    if (merged.has(row.date)) {
      const existing = merged.get(row.date)
      if (row.RMW !== undefined) existing.RMW = row.RMW
      if (row.CMA !== undefined) existing.CMA = row.CMA
    }
  }

  // Merge Momentum data
  for (const row of momData) {
    if (merged.has(row.date)) {
      const existing = merged.get(row.date)
      if (row.Mom !== undefined) existing.MOM = row.Mom
      if (row.MOM !== undefined) existing.MOM = row.MOM
    }
  }

  // Convert to sorted array
  const result = Array.from(merged.values())
  result.sort((a, b) => a.date.localeCompare(b.date))

  return result
}

/**
 * Main download and process function
 */
async function downloadFactorData(frequency = 'daily') {
  console.log(`\nDownloading Fama-French ${frequency} factor data...\n`)

  // Ensure directories exist
  if (!existsSync(OUTPUT_DIR)) {
    mkdirSync(OUTPUT_DIR, { recursive: true })
  }
  if (!existsSync(TEMP_DIR)) {
    mkdirSync(TEMP_DIR, { recursive: true })
  }

  const files = FACTOR_FILES[frequency]
  const csvPaths = {}

  // Download and extract each file
  for (const [key, filename] of Object.entries(files)) {
    const url = `${BASE_URL}/${filename}`
    const zipPath = join(TEMP_DIR, filename)
    const csvPath = join(TEMP_DIR, `${key}.csv`)

    console.log(`Downloading ${filename}...`)

    try {
      await downloadFile(url, zipPath)
      console.log(`  Extracting...`)
      await extractZip(zipPath, csvPath)
      csvPaths[key] = csvPath

      // Clean up ZIP
      unlinkSync(zipPath)
    } catch (err) {
      console.error(`  Error: ${err.message}`)
      continue
    }
  }

  // Parse CSV files
  console.log('\nParsing factor data...')

  let ff3Data = []
  let ff5Data = []
  let momData = []

  if (csvPaths.ff3) {
    const content = readFileSync(csvPaths.ff3, 'utf8')
    ff3Data = parseFactorCSV(content, ['Mkt-RF', 'SMB', 'HML', 'RF'])
    console.log(`  FF3: ${ff3Data.length} records`)
  }

  if (csvPaths.ff5) {
    const content = readFileSync(csvPaths.ff5, 'utf8')
    ff5Data = parseFactorCSV(content, ['Mkt-RF', 'SMB', 'HML', 'RMW', 'CMA', 'RF'])
    console.log(`  FF5: ${ff5Data.length} records`)
  }

  if (csvPaths.mom) {
    const content = readFileSync(csvPaths.mom, 'utf8')
    momData = parseFactorCSV(content, ['Mom', 'MOM'])
    console.log(`  MOM: ${momData.length} records`)
  }

  // Merge all factor data
  console.log('\nMerging factor data...')
  const mergedData = mergeFactorData(ff3Data, ff5Data, momData)
  console.log(`  Total: ${mergedData.length} records`)

  // Get date range
  const startDate = mergedData[0]?.date || 'N/A'
  const endDate = mergedData[mergedData.length - 1]?.date || 'N/A'

  // Create output JSON
  const output = {
    metadata: {
      source: 'Kenneth French Data Library',
      sourceUrl: 'https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html',
      frequency,
      factors: ['Mkt-RF', 'SMB', 'HML', 'RMW', 'CMA', 'MOM', 'RF'],
      dateRange: { start: startDate, end: endDate },
      recordCount: mergedData.length,
      downloadedAt: new Date().toISOString(),
      note: 'Returns are in decimal format (0.001 = 0.1%)'
    },
    data: mergedData
  }

  // Write output file
  const outputPath = join(OUTPUT_DIR, `fama-french-${frequency}.json`)
  writeFileSync(outputPath, JSON.stringify(output, null, 2))
  console.log(`\nSaved to: ${outputPath}`)

  // Clean up temp files
  for (const csvPath of Object.values(csvPaths)) {
    if (existsSync(csvPath)) unlinkSync(csvPath)
  }

  // Summary
  console.log('\n--- Summary ---')
  console.log(`Frequency: ${frequency}`)
  console.log(`Date Range: ${startDate} to ${endDate}`)
  console.log(`Records: ${mergedData.length}`)
  console.log(`Factors: Mkt-RF, SMB, HML, RMW, CMA, MOM, RF`)
  console.log(`Output: ${outputPath}`)

  return output
}

// CLI
const args = process.argv.slice(2)
const frequency = args.includes('--monthly') ? 'monthly' : 'daily'

downloadFactorData(frequency)
  .then(() => {
    console.log('\nDone!')
    process.exit(0)
  })
  .catch(err => {
    console.error('\nFatal error:', err)
    process.exit(1)
  })
