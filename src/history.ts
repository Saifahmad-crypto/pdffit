/**
 * Small local history of compressed files so people can re-download a result
 * without compressing again. Everything stays in this browser (IndexedDB).
 */

const DB_NAME = 'pdffit-history';
const STORE = 'files';
const MAX_ENTRIES = 5;
/** Keep the history light: skip very large results to protect storage quota. */
const MAX_STORED_BYTES = 15 * 1024 * 1024;

export interface HistoryEntry {
  id: string;
  name: string;
  originalBytes: number;
  resultBytes: number;
  settings: string;
  savedAt: number;
  blob: Blob;
}

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

export async function listHistory(): Promise<HistoryEntry[]> {
  const db = await openDb();
  if (!db) return [];
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).getAll();
    request.onsuccess = () => {
      const entries = (request.result as HistoryEntry[]) ?? [];
      resolve(entries.sort((a, b) => b.savedAt - a.savedAt).slice(0, MAX_ENTRIES));
    };
    request.onerror = () => resolve([]);
    tx.oncomplete = () => db.close();
  });
}

export async function addHistory(
  entry: Omit<HistoryEntry, 'id' | 'savedAt'>,
): Promise<void> {
  if (entry.blob.size > MAX_STORED_BYTES) return;
  const db = await openDb();
  if (!db) return;
  const record: HistoryEntry = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    savedAt: Date.now(),
  };
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    // Trim the oldest entries beyond the cap.
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      const request = store.getAll();
      request.onsuccess = () => {
        const all = ((request.result as HistoryEntry[]) ?? []).sort(
          (a, b) => b.savedAt - a.savedAt,
        );
        for (const item of all.slice(MAX_ENTRIES)) store.delete(item.id);
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Storage may be full or blocked; history is a nice-to-have.
  } finally {
    db.close();
  }
}

export async function clearHistory(): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
  db.close();
}
