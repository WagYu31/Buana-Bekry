import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Download,
  Upload,
  Trash2,
  Cloud,
  HardDrive,
  CheckCircle2,
  ShieldCheck,
  Phone,
  MessageCircle,
  Copyright,
  Lock,
  Unlock,
} from 'lucide-react';
import { AuditRecord, StoreMaster } from '../types';
import { exportToExcel } from '../lib/exportExcel';
import {
  hasSupabaseKey,
  hasSupabaseUrl,
  isCloudConfigured,
  isSupabaseUrlValid,
  replaceAllData,
  supabaseKeyKind,
} from '../lib/storage';

interface SettingsViewProps {
  stores: StoreMaster[];
  audits: AuditRecord[];
  onClearAll: () => Promise<void>;
  onImportBackup: (stores: StoreMaster[], audits: AuditRecord[]) => Promise<void>;
  onImportExcel: (file: File) => Promise<{ ok: boolean; message: string }>;
}

const ADMIN_PIN_SHA256 = '62ba6cd2af068f62c7b7bb93000bd8be8fc9aff992812ed1c7f9668bf2efe329';
const ADMIN_PIN_FNV = '294eb548';

async function verifyAdminPin(pin: string): Promise<boolean> {
  const salted = `buana-audit-admin:${pin.trim()}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salted));
    const hex = Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return hex === ADMIN_PIN_SHA256;
  }
  let h = 2166136261;
  for (let i = 0; i < salted.length; i++) {
    h ^= salted.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16) === ADMIN_PIN_FNV;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  stores,
  audits,
  onClearAll,
  onImportBackup,
  onImportExcel,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [importingExcel, setImportingExcel] = useState(false);
  const [pushingCloud, setPushingCloud] = useState(false);
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const handleUnlockAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    const ok = await verifyAdminPin(pinInput);
    if (ok) {
      setAdminUnlocked(true);
      setPinInput('');
    } else {
      setPinError('PIN salah. Hanya Admin yang dapat membuka pengaturan ini.');
    }
  };

  const handleDownloadJson = () => {
    const payload = {
      app: 'BUANA Bakery & Coffee — Audit SC',
      exportedAt: new Date().toISOString(),
      stores,
      audits,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BUANA_Audit_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusNote('Backup JSON berhasil diunduh (termasuk seluruh foto!).');
  };

  const handleUploadJson = async (files: FileList | null) => {
    if (!files || !files[0]) return;
    try {
      const text = await files[0].text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed.stores) || !Array.isArray(parsed.audits)) {
        setStatusNote('Format file backup tidak valid.');
        return;
      }
      await onImportBackup(parsed.stores, parsed.audits);
      setStatusNote(`Berhasil memulihkan ${parsed.stores.length} toko dan ${parsed.audits.length} kunjungan audit!`);
    } catch {
      setStatusNote('Gagal membaca file JSON backup.');
    }
  };

  return (
    <div className="space-y-5 pb-20 lg:pb-8 max-w-4xl mx-auto">
      {/* Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-rose-600 via-pink-600 to-orange-500 text-white p-6 shadow-lg">
        <h1 className="text-xl font-extrabold tracking-tight">Ekspor Laporan &amp; Pengelolaan Data</h1>
        <p className="text-xs text-rose-100 mt-1">
          Impor dan ekspor laporan Excel, pencadangan data, serta status sinkronisasi sistem
        </p>
      </div>

      {statusNote && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-bold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {statusNote}
        </div>
      )}

      {/* Export & Backup Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">Import &amp; Export Excel (.xlsx)</h2>
              <p className="text-xs text-slate-500">Import langsung file Excel yang sudah diisi (40 tab toko / tabel) tanpa ketik ulang!</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="cursor-pointer inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow transition">
              <Upload className="w-3.5 h-3.5" />
              {importingExcel ? 'Membaca…' : 'Import Excel'}
              <input
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={async (e) => {
                  if (!e.target.files?.[0]) return;
                  setImportingExcel(true);
                  const res = await onImportExcel(e.target.files[0]);
                  setStatusNote(res.message);
                  setImportingExcel(false);
                  e.target.value = '';
                }}
              />
            </label>
            <button
              type="button"
              onClick={() => {
                exportToExcel(stores, audits);
                setStatusNote('File Excel (.xlsx) berhasil dibuat & diunduh!');
              }}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow transition"
            >
              <Download className="w-3.5 h-3.5" />
              Export Excel
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">Backup &amp; Restore Lengkap (.json)</h2>
              <p className="text-xs text-slate-500">Pindahkan seluruh data &amp; foto antar perangkat dengan 1 klik</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold transition"
            >
              <Download className="w-3.5 h-3.5" />
              Export Backup
            </button>
            <label className="cursor-pointer inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold transition">
              <Upload className="w-3.5 h-3.5" />
              Import Backup
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  handleUploadJson(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>
      </div>

      {/* Protected Admin Zone: Reset Data Aplikasi + Status Database Cloud */}
      {!adminUnlocked ? (
        <div className="rounded-2xl bg-slate-900 text-white p-5 sm:p-6 shadow-md border border-slate-800 space-y-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-400/30 text-amber-400 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-white">
                  Pengaturan Admin &amp; Database
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30">
                  Terkunci PIN
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                Bagian <strong>Reset Data Aplikasi</strong> dan <strong>Status Database Cloud</strong> dikunci PIN Admin agar data toko tidak terhapus secara tidak sengaja.
              </p>
            </div>
          </div>

          <form onSubmit={handleUnlockAdmin} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              placeholder="Masukkan PIN Admin (6 digit)…"
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value.replace(/\D/g, ''));
                if (pinError) setPinError(null);
              }}
              className="flex-1 rounded-xl bg-slate-800/90 border border-slate-700 px-3.5 py-2.5 text-sm font-bold tracking-[0.25em] text-white placeholder:tracking-normal placeholder:font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
            <button
              type="submit"
              disabled={pinInput.length < 6}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 disabled:opacity-45 text-slate-950 text-xs sm:text-sm font-extrabold shadow transition"
            >
              <Unlock className="w-4 h-4" />
              Buka Kunci
            </button>
          </form>

          {pinError && (
            <p className="text-xs font-bold text-rose-300 bg-rose-500/15 border border-rose-400/30 rounded-xl px-3 py-2">
              {pinError}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900">
              <Unlock className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Mode Admin Terbuka (otomatis terkunci kembali saat keluar halaman)</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setAdminUnlocked(false);
                setConfirmClear(false);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold shrink-0 transition"
            >
              <Lock className="w-3.5 h-3.5" />
              Kunci Kembali
            </button>
          </div>

          {/* Reset Data Controls */}
          <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-3">
            <h2 className="text-sm font-extrabold text-slate-900">Reset Data Aplikasi</h2>
            <p className="text-xs text-slate-600">
              Gunakan tombol di bawah ini hanya jika ingin mengosongkan seluruh data kunjungan dan master toko dari perangkat ini (disarankan Export Backup terlebih dahulu).
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {confirmClear ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await onClearAll();
                      setConfirmClear(false);
                      setStatusNote('Seluruh data berhasil dikosongkan. Siap diisi data asli!');
                    }}
                    className="px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold"
                  >
                    Ya, Kosongkan Semua Data
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-3 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-extrabold transition"
                >
                  <Trash2 className="w-4 h-4" />
                  Kosongkan Semua Data
                </button>
              )}
            </div>
          </div>

          {/* Vercel + Supabase Cloud Sync Status */}
          <div className="rounded-2xl bg-slate-900 text-white p-6 shadow-md space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {isCloudConfigured ? (
                  <Cloud className="w-5 h-5 text-emerald-400 shrink-0" />
                ) : (
                  <HardDrive className="w-5 h-5 text-amber-400 shrink-0" />
                )}
                <h2 className="text-sm font-extrabold">
                  Status Database: {isCloudConfigured ? 'Terhubung Supabase Cloud (Multi-HP Real-Time)' : 'Penyimpanan Lokal Browser (IndexedDB)'}
                </h2>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 shrink-0">
                Siap Vercel
              </span>
            </div>
            <div className="flex flex-wrap gap-2 text-[11px]">
              <span
                className={`px-2.5 py-1 rounded-lg font-bold ${
                  hasSupabaseUrl && isSupabaseUrlValid
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                VITE_SUPABASE_URL:{' '}
                {!hasSupabaseUrl
                  ? '✕ Belum terpasang'
                  : isSupabaseUrlValid
                    ? '✓ Format valid'
                    : '✕ Format salah (wajib https://xxxx.supabase.co)'}
              </span>
              <span
                className={`px-2.5 py-1 rounded-lg font-bold ${
                  hasSupabaseKey && (supabaseKeyKind === 'publishable' || supabaseKeyKind === 'legacy-jwt')
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                VITE_SUPABASE_ANON_KEY:{' '}
                {!hasSupabaseKey
                  ? '✕ Belum terpasang'
                  : supabaseKeyKind === 'publishable'
                    ? '✓ Publishable Key'
                    : supabaseKeyKind === 'legacy-jwt'
                      ? '✓ Anon JWT Key'
                      : supabaseKeyKind === 'secret-wrong'
                        ? '✕ Salah (memakai Secret Key, ganti ke Publishable Key!)'
                        : '✕ Format key tidak dikenali'}
              </span>
            </div>

            {isCloudConfigured && (
              <div className="pt-1 space-y-2">
                <button
                  type="button"
                  disabled={pushingCloud}
                  onClick={async () => {
                    setPushingCloud(true);
                    setStatusError(null);
                    setStatusNote(null);
                    try {
                      if (!isSupabaseUrlValid) {
                        throw new Error('Isi VITE_SUPABASE_URL di Vercel salah format. Wajib: https://xxxx.supabase.co');
                      }
                      if (supabaseKeyKind === 'secret-wrong') {
                        throw new Error('Isi VITE_SUPABASE_ANON_KEY salah memakai sb_secret_. Ganti ke sb_publishable_...');
                      }
                      await replaceAllData(stores, audits, false);
                      setStatusNote(`Sinkron Cloud berhasil! ${stores.length} toko & ${audits.length} audit sudah di-upload ke Supabase.`);
                    } catch (err) {
                      setStatusError(err instanceof Error ? err.message : 'Gagal menghubungi Supabase Cloud.');
                    } finally {
                      setPushingCloud(false);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 text-xs font-extrabold shadow transition"
                >
                  <Cloud className="w-4 h-4" />
                  {pushingCloud ? 'Mengunggah ke Supabase Cloud…' : `Upload ${stores.length} Toko & ${audits.length} Audit ke Cloud Sekarang`}
                </button>
                {statusError && (
                  <div className="rounded-xl bg-rose-500/20 border border-rose-400/40 px-3 py-2 text-xs font-bold text-rose-200">
                    ⚠️ Error Cloud: {statusError}
                  </div>
                )}
              </div>
            )}
            <p className="text-xs text-slate-300 leading-relaxed">
              Untuk mengaktifkan sinkronisasi otomatis antar HP auditor dan HP bos saat sudah di-deploy ke <strong>Vercel</strong>:
            </p>
            <ol className="text-xs text-slate-300 space-y-1 list-decimal list-inside">
              <li>Buat project gratis di <strong>supabase.com</strong> → jalankan file <code className="text-amber-300">supabase-schema.sql</code> di SQL Editor.</li>
              <li>Di dashboard <strong>Vercel → Settings → Environment Variables</strong>, isi <code className="text-amber-300">VITE_SUPABASE_URL</code> dan <code className="text-amber-300">VITE_SUPABASE_ANON_KEY</code> lalu Redeploy.</li>
              <li>Aplikasi otomatis beralih ke mode Cloud Real-Time untuk 100+ toko!</li>
            </ol>
          </div>
        </div>
      )}

      {/* Hak Cipta & Kontak Support Card */}
      <div className="rounded-2xl bg-gradient-to-r from-amber-50 via-white to-emerald-50 p-5 border border-amber-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <Copyright className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">Hak Cipta &amp; Bantuan Teknis</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              © 2026 <strong>Wahyu</strong> • BUANA Bakery &amp; Coffee Audit SC Portal. Hubungi kontak berikut jika butuh bantuan atau penambahan fitur.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href="https://wa.me/6285771593522"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm transition"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp 0857-7159-3522
          </a>
          <a
            href="tel:+6285771593522"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 text-xs font-bold transition"
          >
            <Phone className="w-3.5 h-3.5" />
            Telepon
          </a>
        </div>
      </div>
    </div>
  );
};
