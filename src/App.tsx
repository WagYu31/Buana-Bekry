import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Phone, MessageCircle, LogOut } from 'lucide-react';
import { AuditRecord, NavTab, PhotoItem, StoreMaster } from './types';
import {
  deleteAudit as storageDeleteAudit,
  deleteStore as storageDeleteStore,
  isCloudConfigured,
  loadAllData,
  replaceAllData,
  saveAudit as storageSaveAudit,
  saveStore as storageSaveStore,
} from './lib/storage';
import { importAuditExcelFile, normalizeAreaName } from './lib/importExcel';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { AuditFormView } from './components/AuditFormView';
import { StoresView } from './components/StoresView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { PrintReportModal } from './components/PrintReportModal';
import { PhotoLightbox } from './components/PhotoLightbox';
import { SaveSuccessModal } from './components/SaveSuccessModal';
import { InstallAppBanner } from './components/InstallAppBanner';
import { clearPortalAuthentication, isPortalAuthenticated, LoginGate } from './components/LoginGate';

export function App() {
  const [authenticated, setAuthenticated] = useState<boolean>(() => isPortalAuthenticated());
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [stores, setStores] = useState<StoreMaster[]>([]);
  const [audits, setAudits] = useState<AuditRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const [editingAudit, setEditingAudit] = useState<AuditRecord | null>(null);
  const [formNonce, setFormNonce] = useState(0);
  const [viewingReport, setViewingReport] = useState<AuditRecord | null>(null);
  const [savedSuccess, setSavedSuccess] = useState<{ audit: AuditRecord; isUpdate: boolean } | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<PhotoItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3400);
  };

  const syncData = async (silent = false) => {
    setSyncing(true);
    try {
      const { stores: s, audits: a, source, migratedCount, cloudError } = await loadAllData();
      setStores(s);
      setAudits(a);
      if (migratedCount) {
        showToast(`${migratedCount} data lokal otomatis disinkronkan ke Supabase Cloud!`);
      } else if (cloudError && !silent) {
        showToast(`Gagal hubungi Supabase Cloud (${cloudError}). Cek API Key di Vercel.`);
      } else if (!silent) {
        showToast(
          source === 'cloud'
            ? `Sinkron Cloud sukses (${s.length} toko • ${a.length} audit terbaru).`
            : `Data dimuat (${s.length} toko • ${a.length} audit).`
        );
      }
    } finally {
      setSyncing(false);
    }
  };

  const cleanKnownTypos = (sList: StoreMaster[], aList: AuditRecord[]) => {
    let changed = false;
    const nextStores = sList.map((st) => {
      const fixed = normalizeAreaName(st.area);
      if (fixed !== st.area) {
        changed = true;
        return { ...st, area: fixed };
      }
      return st;
    });
    const nextAudits = aList.map((au) => {
      const fixed = normalizeAreaName(au.area);
      if (fixed !== au.area) {
        changed = true;
        return { ...au, area: fixed };
      }
      return au;
    });
    return { nextStores, nextAudits, changed };
  };

  useEffect(() => {
    if (!authenticated) return;
    setLoading(true);
    loadAllData()
      .then(async ({ stores: s, audits: a, migratedCount, cloudError }) => {
        const { nextStores, nextAudits, changed } = cleanKnownTypos(s, a);
        setStores(nextStores);
        setAudits(nextAudits);
        if (migratedCount) {
          showToast(`${migratedCount} data dari perangkat ini otomatis disinkronkan ke Supabase Cloud!`);
        } else if (cloudError) {
          showToast(`Koneksi Supabase Cloud terkendala (${cloudError}). Cek API Key di Vercel.`);
        }
        if (changed) {
          await replaceAllData(nextStores, nextAudits).catch(() => {});
        }
      })
      .finally(() => setLoading(false));

    // Auto-sync when switching back to browser tab so Boss sees live updates from all 5 auditors!
    if (!isCloudConfigured) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        syncData(true);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [authenticated]);

  const openIssuesCount = useMemo(
    () =>
      audits.reduce(
        (acc, a) =>
          acc +
          a.temuanUtama.filter((t) => t.status !== 'Closed').length +
          a.kerusakan.filter((k) => k.sudahDilaporkan === 'Belum').length +
          a.komplain.filter((k) => k.sudahDitangani === 'Belum').length,
        0
      ),
    [audits]
  );

  const handleSaveAudit = async (record: AuditRecord, autoCreateStore?: StoreMaster) => {
    const isUpdate = audits.some((x) => x.id === record.id);
    if (autoCreateStore) {
      await storageSaveStore(autoCreateStore);
      setStores((prev) => [...prev, autoCreateStore]);
    }
    const saved = await storageSaveAudit(record);
    setAudits((prev) => {
      const exists = prev.some((x) => x.id === saved.id);
      return exists ? prev.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...prev];
    });
    setEditingAudit(null);
    setSavedSuccess({ audit: saved, isUpdate });
  };

  const handleUpdateAuditInline = async (record: AuditRecord) => {
    const saved = await storageSaveAudit(record);
    setAudits((prev) => prev.map((x) => (x.id === saved.id ? saved : x)));
    setViewingReport((cur) => (cur && cur.id === saved.id ? saved : cur));
    showToast('Perubahan & foto berhasil disimpan!');
  };

  const handleDeleteAudit = async (id: string) => {
    await storageDeleteAudit(id);
    setAudits((prev) => prev.filter((x) => x.id !== id));
    showToast('Data kunjungan audit dihapus.');
  };

  const handleSaveStore = async (store: StoreMaster) => {
    await storageSaveStore(store);
    setStores((prev) => {
      const exists = prev.some((x) => x.id === store.id);
      return exists ? prev.map((x) => (x.id === store.id ? store : x)) : [...prev, store];
    });
    showToast(`Toko "${store.nama}" berhasil disimpan.`);
  };

  const handleDeleteStore = async (id: string) => {
    await storageDeleteStore(id);
    setStores((prev) => prev.filter((x) => x.id !== id));
    showToast('Toko dihapus dari Master Toko.');
  };

  const handleRenameArea = async (oldArea: string, newArea: string) => {
    const target = newArea.trim();
    if (!oldArea || !target || oldArea === target) return;
    const nextStores = stores.map((st) => (st.area === oldArea ? { ...st, area: target } : st));
    const nextAudits = audits.map((au) => (au.area === oldArea ? { ...au, area: target, updatedAt: new Date().toISOString() } : au));
    await replaceAllData(nextStores, nextAudits);
    setStores(nextStores);
    setAudits(nextAudits);
    showToast(`Nama Area "${oldArea}" berhasil diganti/digabung menjadi "${target}".`);
  };

  const handleClearAll = async () => {
    await replaceAllData([], [], true);
    setStores([]);
    setAudits([]);
    setEditingAudit(null);
    showToast('Semua data dikosongkan. Siap diisi data asli!');
  };

  const handleImportBackup = async (s: StoreMaster[], a: AuditRecord[]) => {
    try {
      await replaceAllData(s, a);
      setStores(s);
      setAudits(a);
      showToast(`Backup dipulihkan: ${s.length} toko & ${a.length} kunjungan.`);
    } catch (err) {
      setStores(s);
      setAudits(a);
      showToast(err instanceof Error ? err.message : 'Gagal sinkron ke Cloud.');
    }
  };

  const handleImportExcel = async (file: File): Promise<{ ok: boolean; message: string }> => {
    try {
      const res = await importAuditExcelFile(file, audits.length);
      if (res.audits.length === 0) {
        const msg = res.warnings[0] || 'Tidak ada data audit yang terbaca dari file Excel.';
        showToast(msg);
        return { ok: false, message: msg };
      }

      // Merge stores without duplicating existing store names
      const mergedStores = [...stores];
      const storeByName = new Map<string, StoreMaster>();
      mergedStores.forEach((s) => storeByName.set(s.nama.toLowerCase(), s));

      let addedStores = 0;
      for (const impStore of res.stores) {
        const key = impStore.nama.toLowerCase();
        if (!storeByName.has(key)) {
          const newStore: StoreMaster = {
            ...impStore,
            kode: `BN-${String(mergedStores.length + 1).padStart(3, '0')}`,
          };
          mergedStores.push(newStore);
          storeByName.set(key, newStore);
          addedStores++;
        }
      }

      // Merge audits (update if same Store + Date already exists, otherwise prepend as new)
      const mergedAudits = [...audits];
      let addedAudits = 0;
      let updatedAudits = 0;

      for (const impAudit of res.audits) {
        const linkedStore = storeByName.get(impAudit.namaToko.toLowerCase());
        const normalized: AuditRecord = {
          ...impAudit,
          storeId: linkedStore?.id || impAudit.storeId,
        };
        const dupIdx = mergedAudits.findIndex(
          (a) => a.namaToko.toLowerCase() === normalized.namaToko.toLowerCase() && a.tanggal === normalized.tanggal
        );
        if (dupIdx >= 0) {
          mergedAudits[dupIdx] = { ...normalized, id: mergedAudits[dupIdx].id, auditCode: mergedAudits[dupIdx].auditCode };
          updatedAudits++;
        } else {
          mergedAudits.unshift(normalized);
          addedAudits++;
        }
      }

      await replaceAllData(mergedStores, mergedAudits);
      setStores(mergedStores);
      setAudits(mergedAudits);
      setActiveTab('dashboard');
      window.scrollTo({ top: 0, behavior: 'smooth' });

      const msg = `Berhasil import dari Excel! ${addedAudits} kunjungan baru${updatedAudits ? `, ${updatedAudits} diperbarui` : ''}${addedStores ? `, ${addedStores} toko baru didaftarkan` : ''}.`;
      showToast(msg);
      return { ok: true, message: msg };
    } catch (err) {
      const msg =
        err instanceof Error && err.message.includes('Cloud')
          ? err.message
          : 'Gagal membaca file Excel. Pastikan file berformat .xlsx atau .xls yang valid.';
      showToast(msg);
      return { ok: false, message: msg };
    }
  };

  if (!authenticated) {
    return (
      <LoginGate
        onSuccess={() => {
          setLoading(true);
          setAuthenticated(true);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F4F0] text-slate-900 overflow-x-hidden">
      <Sidebar
        activeTab={activeTab}
        onSelect={(tab) => {
          if (tab !== 'audit-form') setEditingAudit(null);
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        storeCount={stores.length}
        auditCount={audits.length}
        openIssuesCount={openIssuesCount}
        syncing={syncing}
        onSync={() => syncData(false)}
      />

      {/* Main Full-Width Content Area */}
      <main className="no-print">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
          <InstallAppBanner />
          {loading ? (
            <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
              <img src="/buana-logo.jpg" alt="BUANA" className="w-16 h-16 rounded-full animate-pulse bg-black" />
              <p className="text-sm font-bold text-slate-500">Memuat Portal Audit BUANA…</p>
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  stores={stores}
                  audits={audits}
                  onStartAudit={() => {
                    setEditingAudit(null);
                    setActiveTab('audit-form');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onImportExcel={handleImportExcel}
                  onViewReport={setViewingReport}
                  onOpenHistory={() => setActiveTab('history')}
                />
              )}

              {activeTab === 'audit-form' && (
                <AuditFormView
                  key={editingAudit?.id || `new-audit-${formNonce}`}
                  stores={stores}
                  existingAuditsCount={audits.length}
                  editingAudit={editingAudit}
                  onSave={handleSaveAudit}
                  onCancelEdit={() => {
                    setEditingAudit(null);
                    setActiveTab('history');
                  }}
                  onPreviewPhoto={setPreviewPhoto}
                />
              )}

              {activeTab === 'stores' && (
                <StoresView
                  stores={stores}
                  audits={audits}
                  onSaveStore={handleSaveStore}
                  onDeleteStore={handleDeleteStore}
                  onRenameArea={handleRenameArea}
                  onViewReport={setViewingReport}
                  onEditAudit={(a) => {
                    setEditingAudit(a);
                    setActiveTab('audit-form');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              )}

              {activeTab === 'history' && (
                <HistoryView
                  audits={audits}
                  onViewReport={setViewingReport}
                  onEditAudit={(a) => {
                    setEditingAudit(a);
                    setActiveTab('audit-form');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onDeleteAudit={handleDeleteAudit}
                  onUpdateAudit={handleUpdateAuditInline}
                  onPreviewPhoto={setPreviewPhoto}
                />
              )}

              {activeTab === 'settings' && (
                <SettingsView
                  stores={stores}
                  audits={audits}
                  onClearAll={handleClearAll}
                  onImportBackup={handleImportBackup}
                  onImportExcel={handleImportExcel}
                />
              )}
            </>
          )}
        </div>
      </main>

      {/* Official Copyright & Support Footer */}
      <footer className="no-print border-t border-slate-200/80 bg-white/80 backdrop-blur-md pb-28 lg:pb-0">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-center sm:text-left">
            <img
              src="/buana-logo.jpg"
              alt="BUANA"
              className="w-7 h-7 rounded-full object-cover ring-1 ring-amber-400 bg-black shrink-0"
            />
            <p className="text-xs text-slate-600">
              <strong className="text-slate-900">© 2026 Wahyu</strong>
              <span className="mx-1.5 text-slate-300">•</span>
              <span>BUANA Bakery &amp; Coffee — Audit SC &amp; BI Portal. All rights reserved.</span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="https://wa.me/6285771593522"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold transition"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WA: 0857-7159-3522
            </a>
            <a
              href="tel:+6285771593522"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
            >
              <Phone className="w-3.5 h-3.5" />
              Telepon
            </a>
            <button
              type="button"
              onClick={() => {
                clearPortalAuthentication();
                setStores([]);
                setAudits([]);
                setViewingReport(null);
                setEditingAudit(null);
                setSavedSuccess(null);
                setActiveTab('dashboard');
                setAuthenticated(false);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar
            </button>
          </div>
        </div>
      </footer>

      {/* Apple-Style Save Success Modal */}
      <SaveSuccessModal
        audit={savedSuccess?.audit || null}
        isUpdate={Boolean(savedSuccess?.isUpdate)}
        onGoDashboard={() => {
          setSavedSuccess(null);
          setActiveTab('dashboard');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onViewReport={(a) => {
          setSavedSuccess(null);
          setActiveTab('dashboard');
          setViewingReport(a);
        }}
        onNewAudit={() => {
          setSavedSuccess(null);
          setEditingAudit(null);
          setFormNonce((n) => n + 1);
          setActiveTab('audit-form');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* Printable Report Modal */}
      <PrintReportModal
        audit={viewingReport}
        onClose={() => setViewingReport(null)}
        onEdit={(a) => {
          setViewingReport(null);
          setEditingAudit(a);
          setActiveTab('audit-form');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onUpdateAudit={handleUpdateAuditInline}
        onPreviewPhoto={setPreviewPhoto}
      />

      {/* Fullscreen Photo Lightbox */}
      <PhotoLightbox photo={previewPhoto} onClose={() => setPreviewPhoto(null)} />

      {/* Live Toast */}
      {toast && (
        <div className="no-print fixed bottom-24 inset-x-4 sm:inset-x-auto sm:right-4 lg:bottom-6 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl bg-slate-900 text-white text-xs font-bold shadow-2xl border border-amber-400/40">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default App;
