const DB_NAME = 'pdffit-handoff';
const STORE_NAME = 'files';
const KEY = 'pending';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveHandoffFile(
  name: string,
  bytes: Uint8Array,
  mimeType = 'application/pdf',
): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({ name, bytes: bytes.slice(), mimeType }, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function takeHandoffFile(): Promise<File | null> {
  const db = await openDb();
  try {
    const record = await new Promise<{ name: string; bytes: Uint8Array; mimeType?: string } | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const getReq = store.get(KEY);
        getReq.onsuccess = () => {
          store.delete(KEY);
          resolve(getReq.result as { name: string; bytes: Uint8Array; mimeType?: string } | undefined);
        };
        getReq.onerror = () => reject(getReq.error);
      },
    );
    if (!record?.bytes) return null;
    return new File([record.bytes as BlobPart], record.name, {
      type: record.mimeType || 'application/pdf',
    });
  } catch {
    return null;
  } finally {
    db.close();
  }
}
