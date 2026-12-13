import type { SaveFile } from './save-file.js';

/**
 * Where saves are kept. The game only talks to this interface,
 * so IndexedDB can later be swapped for a server without touching game code.
 */
export interface SaveStorage {
  read(): Promise<unknown>;
  write(file: SaveFile): Promise<void>;
  clear(): Promise<void>;
}

const DB_NAME = 'reading-village';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const SAVE_KEY = 'main';

/** Turns an IndexedDB request into a Promise. */
function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function openDatabase(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, DB_VERSION);
    // Runs only when the database is created or DB_VERSION goes up
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Close other Reading Village tabs and reload.'));
  });
}

export function createIndexedDbStorage(factory: IDBFactory = indexedDB): SaveStorage {
  let dbPromise: Promise<IDBDatabase> | null = null;
  const db = () => (dbPromise ??= openDatabase(factory));

  async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>) {
    const tx = (await db()).transaction(STORE_NAME, mode);
    const result = await promisify(work(tx.objectStore(STORE_NAME)));
    // Wait for the transaction itself, so a write is really on disk when we resolve
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    return result;
  }

  return {
    read: () => run('readonly', (store) => store.get(SAVE_KEY)),
    write: async (file) => {
      await run('readwrite', (store) => store.put(file, SAVE_KEY));
    },
    clear: async () => {
      await run('readwrite', (store) => store.delete(SAVE_KEY));
    },
  };
}

/** Keeps the save in memory. Used by tests and as a fallback when IndexedDB is unavailable. */
export function createMemoryStorage(initial?: unknown): SaveStorage {
  let data: unknown = initial;
  return {
    read: async () => structuredClone(data),
    write: async (file) => {
      data = structuredClone(file);
    },
    clear: async () => {
      data = undefined;
    },
  };
}
