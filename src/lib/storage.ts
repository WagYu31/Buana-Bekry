import { AuditRecord, StoreMaster } from '../types';

/**
 * Dual-Mode Storage Engine:
 * 1) Out-of-the-box: IndexedDB (handles hundreds of MBs of photos + thousands of audits cleanly offline & on Vercel!)
 * 2) Optional Cloud Sync: If VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY are configured in Vercel Env Vars,
 *    automatically syncs Stores & Audits to Supabase PostgreSQL via REST API (zero extra SDK bundle!).
 */

const DB_NAME = 'buana_audit_sc_db_v1';
const DB_VERSION = 1;
const STORE_AUDITS = 'audits';
const STORE_STORES = 'stores';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, '') || '';
const SUPABASE_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || '';

export const isCloudConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_AUDITS)) {
        db.createObjectStore(STORE_AUDITS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_STORES)) {
        db.createObjectStore(STORE_STORES, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut<T>(storeName: string, item: T): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(storeName: string, id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbReplaceAll<T>(storeName: string, items: T[]): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const os = tx.objectStore(storeName);
    os.clear();
    for (const item of items) os.put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Supabase REST helpers (used automatically when env vars are present)
function sbHeaders() {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates',
  };
}

export async function loadAllData(): Promise<{ stores: StoreMaster[]; audits: AuditRecord[]; source: 'cloud' | 'local' }> {
  if (isCloudConfigured) {
    try {
      const [sRes, aRes] = await Promise.all([
        fetch(`${SUPABASE_URL}/rest/v1/buana_stores?select=payload`, { headers: sbHeaders() }),
        fetch(`${SUPABASE_URL}/rest/v1/buana_audits?select=payload`, { headers: sbHeaders() }),
      ]);
      if (sRes.ok && aRes.ok) {
        const sRows = (await sRes.json()) as { payload: StoreMaster }[];
        const aRows = (await aRes.json()) as { payload: AuditRecord }[];
        const stores = sRows.map((r) => r.payload);
        const audits = aRows.map((r) => r.payload);
        await Promise.all([idbReplaceAll(STORE_STORES, stores), idbReplaceAll(STORE_AUDITS, audits)]);
        return { stores, audits, source: 'cloud' };
      }
    } catch {
      // Gracefully fall back to local IndexedDB cache when offline
    }
  }
  const [stores, audits] = await Promise.all([idbGetAll<StoreMaster>(STORE_STORES), idbGetAll<AuditRecord>(STORE_AUDITS)]);
  return { stores, audits, source: 'local' };
}

export async function saveStore(store: StoreMaster): Promise<void> {
  await idbPut(STORE_STORES, store);
  if (isCloudConfigured) {
    await fetch(`${SUPABASE_URL}/rest/v1/buana_stores`, {
      method: 'POST',
      headers: sbHeaders(),
      body: JSON.stringify({ id: store.id, payload: store }),
    }).catch(() => {});
  }
}

export async function deleteStore(id: string): Promise<void> {
  await idbDelete(STORE_STORES, id);
  if (isCloudConfigured) {
    await fetch(`${SUPABASE_URL}/rest/v1/buana_stores?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: sbHeaders(),
    }).catch(() => {});
  }
}

export async function saveAudit(audit: AuditRecord): Promise<void> {
  await idbPut(STORE_AUDITS, audit);
  if (isCloudConfigured) {
    await fetch(`${SUPABASE_URL}/rest/v1/buana_audits`, {
      method: 'POST',
      headers: sbHeaders(),
      body: JSON.stringify({ id: audit.id, payload: audit }),
    }).catch(() => {});
  }
}

export async function deleteAudit(id: string): Promise<void> {
  await idbDelete(STORE_AUDITS, id);
  if (isCloudConfigured) {
    await fetch(`${SUPABASE_URL}/rest/v1/buana_audits?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: sbHeaders(),
    }).catch(() => {});
  }
}

export async function replaceAllData(stores: StoreMaster[], audits: AuditRecord[]): Promise<void> {
  await Promise.all([idbReplaceAll(STORE_STORES, stores), idbReplaceAll(STORE_AUDITS, audits)]);
  if (isCloudConfigured) {
    if (stores.length > 0) {
      await fetch(`${SUPABASE_URL}/rest/v1/buana_stores`, {
        method: 'POST',
        headers: sbHeaders(),
        body: JSON.stringify(stores.map((s) => ({ id: s.id, payload: s }))),
      }).catch(() => {});
    }
    if (audits.length > 0) {
      await fetch(`${SUPABASE_URL}/rest/v1/buana_audits`, {
        method: 'POST',
        headers: sbHeaders(),
        body: JSON.stringify(audits.map((a) => ({ id: a.id, payload: a }))),
      }).catch(() => {});
    }
  }
}
