// Minimal promise wrapper around IndexedDB. All data stays on the device.

const DB_NAME = 'hansus-habits';
const VERSION = 1;
const STORES = { habits: 'id', logs: 'id', sleep: 'date', quotes: 'id', kv: 'key' };
export const STORE_NAMES = Object.keys(STORES);

let dbPromise;
function open() {
  dbPromise ||= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const [name, keyPath] of Object.entries(STORES)) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => resolve(req ? req.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export const getAll = (store) => tx(store, 'readonly', (s) => s.getAll());
export const put = (store, value) => tx(store, 'readwrite', (s) => void s.put(value));
export const del = (store, key) => tx(store, 'readwrite', (s) => void s.delete(key));
export const clear = (store) => tx(store, 'readwrite', (s) => void s.clear());
export const putMany = (store, values) => tx(store, 'readwrite', (s) => void values.forEach((v) => s.put(v)));
export const delWhere = (store, pred) =>
  tx(store, 'readwrite', (s) => {
    const req = s.openCursor();
    req.onsuccess = () => {
      const c = req.result;
      if (!c) return;
      if (pred(c.value)) c.delete();
      c.continue();
    };
  });
