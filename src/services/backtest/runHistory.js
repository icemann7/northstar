/**
 * Backtest Run History — IndexedDB persistence
 * Stores up to 25 recent backtest runs with config + results
 */

const DB_NAME = 'northstar-backtest'
const DB_VERSION = 1
const STORE_NAME = 'runs'
const MAX_RUNS = 25

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = e => {
      const db = e.target.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' })
        store.createIndex('timestamp', 'timestamp', { unique: false })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function saveRun(run) {
  try {
    const db = await openDB()
    const id = 'run_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8)
    const entry = { id, timestamp: Date.now(), ...run }

    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    store.put(entry)
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error)
    })

    // Prune old runs if over limit
    await pruneOldRuns()
    return id
  } catch (err) {
    console.warn('[RunHistory] Save failed:', err)
    return null
  }
}

export async function getAllRuns() {
  try {
    const db = await openDB()
    const tx = db.transaction(STORE_NAME, 'readonly')
    const store = tx.objectStore(STORE_NAME)
    const index = store.index('timestamp')

    return new Promise((resolve, reject) => {
      const request = index.getAll()
      request.onsuccess = () => {
        // Sort newest first
        const runs = request.result.sort((a, b) => b.timestamp - a.timestamp)
        resolve(runs)
      }
      request.onerror = () => reject(request.error)
    })
  } catch (err) {
    console.warn('[RunHistory] Load failed:', err)
    return []
  }
}

export async function getRun(id) {
  try {
    const db = await openDB()
    const tx = db.transaction(STORE_NAME, 'readonly')
    const store = tx.objectStore(STORE_NAME)
    return new Promise((resolve, reject) => {
      const request = store.get(id)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  } catch (err) {
    console.warn('[RunHistory] Get failed:', err)
    return null
  }
}

export async function deleteRun(id) {
  try {
    const db = await openDB()
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).delete(id)
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error)
    })
  } catch (err) {
    console.warn('[RunHistory] Delete failed:', err)
  }
}

async function pruneOldRuns() {
  const runs = await getAllRuns()
  if (runs.length > MAX_RUNS) {
    const toDelete = runs.slice(MAX_RUNS)
    const db = await openDB()
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    toDelete.forEach(run => store.delete(run.id))
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error)
    })
  }
}

export async function clearAllRuns() {
  try {
    const db = await openDB()
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).clear()
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error)
    })
  } catch (err) {
    console.warn('[RunHistory] Clear failed:', err)
  }
}
