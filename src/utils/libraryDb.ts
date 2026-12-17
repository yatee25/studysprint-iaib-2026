import { LibraryMaterial } from '../types/study';

const DB_NAME = 'studysprint_ai_library_v1';
const DB_VERSION = 1;
const STORE_MATERIALS = 'materials';
const STORE_FILES = 'files';

interface StoredFileRecord {
  id: string;
  fileName: string;
  mimeType: string;
  blob: Blob;
  savedAt: string;
}

// Graceful in-memory fallback when IndexedDB is unavailable in restricted contexts
const memoryMaterials = new Map<string, LibraryMaterial>();
const memoryFiles = new Map<string, Blob>();

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openLibraryDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_MATERIALS)) {
          const store = db.createObjectStore(STORE_MATERIALS, { keyPath: 'id' });
          store.createIndex('lastOpenedAt', 'lastOpenedAt', { unique: false });
          store.createIndex('kind', 'kind', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_FILES)) {
          db.createObjectStore(STORE_FILES, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

function sortByRecent(items: LibraryMaterial[]): LibraryMaterial[] {
  return [...items].sort((a, b) => {
    const tA = new Date(a.lastOpenedAt || a.updatedAt || a.createdAt).getTime();
    const tB = new Date(b.lastOpenedAt || b.updatedAt || b.createdAt).getTime();
    return tB - tA;
  });
}

export async function getAllLibraryMaterials(): Promise<LibraryMaterial[]> {
  const db = await openLibraryDb();
  if (!db) {
    return sortByRecent(Array.from(memoryMaterials.values()));
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_MATERIALS, 'readonly');
      const store = tx.objectStore(STORE_MATERIALS);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result) ? (req.result as LibraryMaterial[]) : [];
        resolve(sortByRecent(list));
      };
      req.onerror = () => resolve(sortByRecent(Array.from(memoryMaterials.values())));
    } catch {
      resolve(sortByRecent(Array.from(memoryMaterials.values())));
    }
  });
}

export async function saveLibraryMaterial(
  material: LibraryMaterial,
  rawFileBlob?: Blob
): Promise<void> {
  memoryMaterials.set(material.id, material);
  if (rawFileBlob) {
    memoryFiles.set(material.id, rawFileBlob);
  }

  const db = await openLibraryDb();
  if (!db) return;

  return new Promise((resolve, reject) => {
    try {
      const stores = rawFileBlob ? [STORE_MATERIALS, STORE_FILES] : [STORE_MATERIALS];
      const tx = db.transaction(stores, 'readwrite');
      tx.objectStore(STORE_MATERIALS).put(material);
      if (rawFileBlob) {
        const record: StoredFileRecord = {
          id: material.id,
          fileName: material.fileName ?? material.title,
          mimeType: rawFileBlob.type || 'application/octet-stream',
          blob: rawFileBlob,
          savedAt: new Date().toISOString(),
        };
        tx.objectStore(STORE_FILES).put(record);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save material to IndexedDB.'));
    } catch (err) {
      reject(err);
    }
  });
}

export async function getLibraryFileBlob(id: string): Promise<Blob | null> {
  const db = await openLibraryDb();
  if (!db) {
    return memoryFiles.get(id) ?? null;
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_FILES, 'readonly');
      const req = tx.objectStore(STORE_FILES).get(id);
      req.onsuccess = () => {
        const rec = req.result as StoredFileRecord | undefined;
        resolve(rec?.blob ?? memoryFiles.get(id) ?? null);
      };
      req.onerror = () => resolve(memoryFiles.get(id) ?? null);
    } catch {
      resolve(memoryFiles.get(id) ?? null);
    }
  });
}

export async function deleteLibraryMaterial(id: string): Promise<void> {
  memoryMaterials.delete(id);
  memoryFiles.delete(id);

  const db = await openLibraryDb();
  if (!db) return;

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction([STORE_MATERIALS, STORE_FILES], 'readwrite');
      tx.objectStore(STORE_MATERIALS).delete(id);
      tx.objectStore(STORE_FILES).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to delete material.'));
    } catch (err) {
      reject(err);
    }
  });
}

export async function clearAllLibraryMaterials(): Promise<void> {
  memoryMaterials.clear();
  memoryFiles.clear();

  const db = await openLibraryDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction([STORE_MATERIALS, STORE_FILES], 'readwrite');
      tx.objectStore(STORE_MATERIALS).clear();
      tx.objectStore(STORE_FILES).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
