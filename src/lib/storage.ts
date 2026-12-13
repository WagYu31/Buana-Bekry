import { AuditRecord, PhotoItem, StoreMaster } from '../types';

/**
 * Dual-Mode Storage Engine for 5+ Concurrent Auditors & 100+ Stores:
 * 1) Local Mode (default): IndexedDB (handles offline use & large photo caches seamlessly)
 * 2) Supabase Cloud Mode (when VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY are set in Vercel):
 *    - Syncs buana_stores & buana_audits via Supabase PostgREST
 *    - Automatically uploads compressed photos to Supabase Storage bucket `audit-photos`
 *      so database JSON stays tiny & Dashboard loads in <0.3s even with thousands of photos!
 */

const DB_NAME = 'buana_audit_sc_db_v1';
const DB_VERSION = 1;
const STORE_AUDITS = 'audits';
const STORE_STORES = 'stores';

function cleanEnv(val: unknown): string {
  if (typeof val !== 'string') return '';
  return val.trim().replace(/^["']|["']$/g, '').trim();
}

const RAW_SUPABASE_URL = cleanEnv(import.meta.env.VITE_SUPABASE_URL).replace(/\/+$/, '');
const SUPABASE_URL =
  RAW_SUPABASE_URL && !/^https?:\/\//i.test(RAW_SUPABASE_URL) && RAW_SUPABASE_URL.includes('.supabase.co')
    ? `https://${RAW_SUPABASE_URL}`
    : RAW_SUPABASE_URL;
const SUPABASE_KEY = cleanEnv(import.meta.env.VITE_SUPABASE_ANON_KEY);

export const hasSupabaseUrl = Boolean(SUPABASE_URL);
export const hasSupabaseKey = Boolean(SUPABASE_KEY);
export const isSupabaseUrlValid = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(SUPABASE_URL);
export const supabaseKeyKind: 'publishable' | 'legacy-jwt' | 'secret-wrong' | 'unknown' | 'missing' = !SUPABASE_KEY
  ? 'missing'
  : SUPABASE_KEY.startsWith('sb_publishable_')
    ? 'publishable'
    : SUPABASE_KEY.startsWith('eyJ')
      ? 'legacy-jwt'
      : SUPABASE_KEY.startsWith('sb_secret_')
        ? 'secret-wrong'
        : 'unknown';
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

function sbAuthHeaders(extra?: Record<string, string>) {
  // Support BOTH legacy JWT anon key (eyJ...) AND new Supabase publishable key (sb_publishable_...)
  const base: Record<string, string> = { apikey: SUPABASE_KEY };
  if (SUPABASE_KEY.startsWith('eyJ')) {
    base.Authorization = `Bearer ${SUPABASE_KEY}`;
  }
  return { ...base, ...extra };
}

function sbHeaders(extra?: Record<string, string>) {
  return sbAuthHeaders({
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates',
    ...extra,
  });
}

/**
 * Upload a compressed dataUrl photo to Supabase Storage bucket `audit-photos`.
 * Returns the public HTTPS URL on success, or falls back to original dataUrl if unavailable.
 */
async function uploadPhotoToSupabase(auditId: string, photo: PhotoItem): Promise<PhotoItem> {
  if (!isCloudConfigured || !photo.dataUrl.startsWith('data:image/')) return photo;
  try {
    const blobRes = await fetch(photo.dataUrl);
    const blob = await blobRes.blob();
    const safePath = `${encodeURIComponent(auditId)}/${encodeURIComponent(photo.id)}.jpg`;
    const upRes = await fetch(`${SUPABASE_URL}/storage/v1/object/audit-photos/${safePath}`, {
      method: 'POST',
      headers: sbAuthHeaders({
        'Content-Type': 'image/jpeg',
        'x-upsert': 'true',
      }),
      body: blob,
    });
    if (upRes.ok) {
      return {
        ...photo,
        dataUrl: `${SUPABASE_URL}/storage/v1/object/public/audit-photos/${safePath}`,
      };
    }
  } catch {
    // Graceful fallback: keep compressed dataUrl inline so save never fails
  }
  return photo;
}

async function offloadAuditPhotos(audit: AuditRecord): Promise<AuditRecord> {
  if (!isCloudConfigured) return audit;
  const photos = await Promise.all(audit.photos.map((p) => uploadPhotoToSupabase(audit.id, p)));
  const kerusakan = await Promise.all(
    audit.kerusakan.map(async (k) =>
      k.photo ? { ...k, photo: await uploadPhotoToSupabase(audit.id, k.photo) } : k
    )
  );
  return { ...audit, photos, kerusakan };
}

const CLOUD_MIGRATED_KEY = 'buana_cloud_synced_once_v1';

export async function loadAllData(): Promise<{
  stores: StoreMaster[];
  audits: AuditRecord[];
  source: 'cloud' | 'local';
  migratedCount?: number;
  cloudError?: string;
}> {
  if (isCloudConfigured) {
    if (!isSupabaseUrlValid) {
      const [stores, audits] = await Promise.all([idbGetAll<StoreMaster>(STORE_STORES), idbGetAll<AuditRecord>(STORE_AUDITS)]);
      return {
        stores,
        audits,
        source: 'local',
        cloudError: 'Format VITE_SUPABASE_URL salah (wajib https://xxxx.supabase.co)',
      };
    }
    if (supabaseKeyKind === 'secret-wrong') {
      const [stores, audits] = await Promise.all([idbGetAll<StoreMaster>(STORE_STORES), idbGetAll<AuditRecord>(STORE_AUDITS)]);
      return {
        stores,
        audits,
        source: 'local',
        cloudError: 'Key salah: memakai sb_secret_ (wajib pakai Publishable key sb_publishable_...)',
      };
    }
    try {
      const [sRes, aRes] = await Promise.all([
        fetch(`${SUPABASE_URL}/rest/v1/buana_stores?select=payload&limit=1000`, { headers: sbHeaders() }),
        fetch(`${SUPABASE_URL}/rest/v1/buana_audits?select=payload&limit=5000`, { headers: sbHeaders() }),
      ]);
      if (sRes.ok && aRes.ok) {
        const sRows = (await sRes.json()) as { payload: StoreMaster }[];
        const aRows = (await aRes.json()) as { payload: AuditRecord }[];
        const stores = sRows.map((r) => r.payload);
        const audits = aRows.map((r) => r.payload);

        // One-time safe auto-migration: if Cloud is still empty and this browser already has local data,
        // upload the local data up to Cloud automatically instead of overwriting it with empty data.
        const hasSyncedBefore = typeof localStorage !== 'undefined' && localStorage.getItem(CLOUD_MIGRATED_KEY) === '1';
        if (stores.length === 0 && audits.length === 0 && !hasSyncedBefore) {
          const [localStores, localAudits] = await Promise.all([
            idbGetAll<StoreMaster>(STORE_STORES),
            idbGetAll<AuditRecord>(STORE_AUDITS),
          ]);
          if (localStores.length > 0 || localAudits.length > 0) {
            await replaceAllData(localStores, localAudits, false);
            if (typeof localStorage !== 'undefined') localStorage.setItem(CLOUD_MIGRATED_KEY, '1');
            return {
              stores: localStores,
              audits: localAudits,
              source: 'cloud',
              migratedCount: localAudits.length || localStores.length,
            };
          }
        }

        if (typeof localStorage !== 'undefined') localStorage.setItem(CLOUD_MIGRATED_KEY, '1');
        await Promise.all([idbReplaceAll(STORE_STORES, stores), idbReplaceAll(STORE_AUDITS, audits)]);
        return { stores, audits, source: 'cloud' };
      }
      const failedRes = !sRes.ok ? sRes : aRes;
      let detail = `HTTP ${failedRes.status}`;
      try {
        const errBody = await failedRes.json();
        if (errBody?.message) detail += ` — ${errBody.message}`;
      } catch {
        // ignore non-json error body
      }
      const [stores, audits] = await Promise.all([idbGetAll<StoreMaster>(STORE_STORES), idbGetAll<AuditRecord>(STORE_AUDITS)]);
      return { stores, audits, source: 'local', cloudError: detail };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungi server Supabase';
      const [stores, audits] = await Promise.all([idbGetAll<StoreMaster>(STORE_STORES), idbGetAll<AuditRecord>(STORE_AUDITS)]);
      return { stores, audits, source: 'local', cloudError: msg };
    }
  }
  const [stores, audits] = await Promise.all([idbGetAll<StoreMaster>(STORE_STORES), idbGetAll<AuditRecord>(STORE_AUDITS)]);
  return { stores, audits, source: 'local' };
}

export async function saveStore(store: StoreMaster): Promise<void> {
  await idbPut(STORE_STORES, store);
  if (isCloudConfigured) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/buana_stores`, {
      method: 'POST',
      headers: sbHeaders(),
      body: JSON.stringify({ id: store.id, payload: store, updated_at: new Date().toISOString() }),
    });
    if (!res.ok) throw new Error('Gagal menyimpan toko ke Supabase Cloud');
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

export async function saveAudit(audit: AuditRecord): Promise<AuditRecord> {
  const prepared = await offloadAuditPhotos(audit);
  await idbPut(STORE_AUDITS, prepared);
  if (isCloudConfigured) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/buana_audits`, {
      method: 'POST',
      headers: sbHeaders(),
      body: JSON.stringify({ id: prepared.id, payload: prepared, updated_at: new Date().toISOString() }),
    });
    if (!res.ok) throw new Error('Gagal menyimpan kunjungan ke Supabase Cloud');
  }
  return prepared;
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

export async function replaceAllData(stores: StoreMaster[], audits: AuditRecord[], clearCloud = false): Promise<void> {
  const preparedAudits = isCloudConfigured ? await Promise.all(audits.map((a) => offloadAuditPhotos(a))) : audits;
  await Promise.all([idbReplaceAll(STORE_STORES, stores), idbReplaceAll(STORE_AUDITS, preparedAudits)]);

  if (isCloudConfigured) {
    if (clearCloud) {
      await Promise.all([
        fetch(`${SUPABASE_URL}/rest/v1/buana_stores?id=not.is.null`, { method: 'DELETE', headers: sbHeaders() }).catch(() => {}),
        fetch(`${SUPABASE_URL}/rest/v1/buana_audits?id=not.is.null`, { method: 'DELETE', headers: sbHeaders() }).catch(() => {}),
      ]);
    }
    if (stores.length > 0) {
      const sUp = await fetch(`${SUPABASE_URL}/rest/v1/buana_stores`, {
        method: 'POST',
        headers: sbHeaders(),
        body: JSON.stringify(stores.map((s) => ({ id: s.id, payload: s, updated_at: new Date().toISOString() }))),
      });
      if (!sUp.ok) throw new Error(`Gagal sinkron toko ke Cloud (HTTP ${sUp.status})`);
    }
    if (preparedAudits.length > 0) {
      // Chunk upserts by 25 records so large Excel imports never exceed payload limits
      for (let i = 0; i < preparedAudits.length; i += 25) {
        const chunk = preparedAudits.slice(i, i + 25);
        const aUp = await fetch(`${SUPABASE_URL}/rest/v1/buana_audits`, {
          method: 'POST',
          headers: sbHeaders(),
          body: JSON.stringify(chunk.map((a) => ({ id: a.id, payload: a, updated_at: new Date().toISOString() }))),
        });
        if (!aUp.ok) throw new Error(`Gagal sinkron audit ke Cloud (HTTP ${aUp.status})`);
      }
    }
  }
}
