// Items are stored in IndexedDB on this device, photos included (as Blobs).

const DB_NAME = 'digital-closet';
const DB_VERSION = 1;
const STORE = 'items';

let dbPromise = null;

function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    dbPromise.catch(() => {
      dbPromise = null;
    });
  }
  return dbPromise;
}

function run(mode, work) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const store = tx.objectStore(STORE);
        let result;
        Promise.resolve(work(store)).then((value) => {
          result = value;
        });
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error('The save was cancelled.'));
      })
  );
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function getAllItems() {
  return run('readonly', (store) => requestResult(store.getAll()));
}

export function putItem(item) {
  return run('readwrite', (store) => {
    store.put(item);
  });
}

export function putItems(items) {
  return run('readwrite', (store) => {
    for (const item of items) store.put(item);
  });
}

export function deleteItem(id) {
  return run('readwrite', (store) => {
    store.delete(id);
  });
}

/** Ask the browser not to clear this site's storage when the device is low on space. */
export async function requestPersistentStorage() {
  try {
    if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    // Not supported or refused; the data is still saved, just not protected from eviction.
  }
}
