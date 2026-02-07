/**
 * Shareable Backtest Link Utilities
 *
 * Encode/decode backtest configuration into URL parameters
 * for sharing backtest setups via link.
 * Uses JSON -> base64 encoding (no external dependencies).
 */

/**
 * Encode backtest config into a compact base64 string
 */
export function encodeConfig(config) {
  try {
    const minimal = {
      s: config.strategy,
      sy: config.symbols,
      sd: config.startDate,
      ed: config.endDate,
      c: config.capital,
      cm: config.commission,
      ac: config.assetClass,
    }
    Object.keys(minimal).forEach(k => minimal[k] === undefined && delete minimal[k])
    return btoa(JSON.stringify(minimal))
  } catch {
    return null
  }
}

/**
 * Decode a config from a base64-encoded string
 */
export function decodeConfig(encoded) {
  try {
    const data = JSON.parse(atob(encoded))
    return {
      strategy: data.s,
      symbols: data.sy,
      startDate: data.sd,
      endDate: data.ed,
      capital: data.c,
      commission: data.cm,
      assetClass: data.ac,
    }
  } catch {
    return null
  }
}

/**
 * Generate a full shareable URL with the current config
 */
export function generateShareableUrl(config) {
  const encoded = encodeConfig(config)
  if (!encoded) return null
  const url = new URL(window.location.href)
  url.search = ''
  url.searchParams.set('config', encoded)
  return url.toString()
}

/**
 * Check URL for shared config on page load
 */
export function getSharedConfig() {
  try {
    const params = new URLSearchParams(window.location.search)
    const encoded = params.get('config')
    if (!encoded) return null
    return decodeConfig(encoded)
  } catch {
    return null
  }
}

/**
 * Copy shareable link to clipboard
 */
export async function copyShareableLink(config) {
  const url = generateShareableUrl(config)
  if (!url) return false
  try {
    await navigator.clipboard.writeText(url)
    return true
  } catch {
    const textarea = document.createElement('textarea')
    textarea.value = url
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    document.execCommand('copy')
    document.body.removeChild(textarea)
    return true
  }
}
