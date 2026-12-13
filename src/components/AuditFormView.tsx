import React, { useMemo, useState } from 'react';
import {
  Check,
  X,
  Minus,
  Camera,
  Trash2,
  Plus,
  Save,
  CheckCheck,
  Sparkles,
  Wrench,
  MessageSquareWarning,
  GraduationCap,
  ClipboardList,
  Image as ImageIcon,
  ZoomIn,
  Coffee,
} from 'lucide-react';
import { AUDIT_SECTIONS, EXPRESS_NA_CODES } from '../data/checklist';
import {
  AuditRecord,
  CheckStatus,
  KerusakanItem,
  KomplainItem,
  PhotoItem,
  PrevFindingStatus,
  SpgEvaluation,
  StoreMaster,
  TemuanUtamaItem,
  TrainingItem,
  VisitType,
} from '../types';
import { computeAuditScore, getScoreTone } from '../lib/scoring';
import { compressImageFile, estimateDataUrlKB } from '../lib/imageCompress';

interface AuditFormViewProps {
  stores: StoreMaster[];
  existingAuditsCount: number;
  editingAudit: AuditRecord | null;
  onSave: (record: AuditRecord, autoCreateStore?: StoreMaster) => Promise<void>;
  onCancelEdit: () => void;
  onPreviewPhoto: (photo: PhotoItem) => void;
}

const uid = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

function normalizeTimeHHMM(val: string, fallback: string): string {
  const m = val.trim().match(/^(\d{1,2})[:.](\d{2})/);
  if (!m) return fallback;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

function buildInitialState(editing: AuditRecord | null, nextSeq: number): AuditRecord {
  if (editing) {
    const copy: AuditRecord = JSON.parse(JSON.stringify(editing));
    copy.jamDatang = normalizeTimeHHMM(copy.jamDatang || '', '09:00');
    copy.jamPulang = normalizeTimeHHMM(copy.jamPulang || '', '11:30');
    return copy;
  }
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: uid('aud'),
    auditCode: `AUD-${String(nextSeq).padStart(3, '0')}`,
    storeId: '',
    namaToko: '',
    area: '',
    areaManager: '',
    tanggal: today,
    jamDatang: '09:00',
    jamPulang: '11:30',
    namaAuditSC: '',
    kepalaToko: '',
    namaSpgBertugas: '',
    jenisKunjungan: 'Rutin',
    temuanSebelumnyaStatus: 'N/A (Kunjungan Pertama)',
    temuanSebelumnyaDetail: '',
    answers: {},
    itemNotes: {},
    catatanStokMkt: '',
    spgEvaluations: [],
    kerusakan: [],
    komplain: [],
    anakTraining: [],
    temuanUtama: [],
    photos: [],
    driveLink: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export const AuditFormView: React.FC<AuditFormViewProps> = ({
  stores,
  existingAuditsCount,
  editingAudit,
  onSave,
  onCancelEdit,
  onPreviewPhoto,
}) => {
  const [form, setForm] = useState<AuditRecord>(() => buildInitialState(editingAudit, existingAuditsCount + 1));
  const [saving, setSaving] = useState(false);
  const [uploadingTag, setUploadingTag] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const scoreSummary = useMemo(() => computeAuditScore(form.answers, form.spgEvaluations), [form.answers, form.spgEvaluations]);
  const scoreTone = getScoreTone(scoreSummary.score);

  const existingAreas = useMemo(
    () => Array.from(new Set(stores.map((s) => s.area).filter(Boolean))).sort(),
    [stores]
  );

  const selectedMasterStore = useMemo(
    () => stores.find((s) => s.id === form.storeId || s.nama.toLowerCase() === form.namaToko.trim().toLowerCase()),
    [stores, form.storeId, form.namaToko]
  );

  const handleSelectStore = (storeId: string) => {
    if (storeId === '__custom__') {
      setForm((prev) => ({ ...prev, storeId: '', namaToko: '', area: '', areaManager: '', kepalaToko: '' }));
      return;
    }
    const found = stores.find((s) => s.id === storeId);
    if (!found) return;
    setForm((prev) => ({
      ...prev,
      storeId: found.id,
      namaToko: found.nama,
      area: found.area,
      areaManager: found.areaManager,
      kepalaToko: prev.kepalaToko || found.kepalaToko,
    }));
  };

  const setAnswer = (code: string, status: CheckStatus) => {
    setForm((prev) => ({
      ...prev,
      answers: {
        ...prev.answers,
        [code]: prev.answers[code] === status ? '' : status,
      },
    }));
  };

  const markSectionAllSesuai = (codes: string[]) => {
    setForm((prev) => {
      const next = { ...prev.answers };
      codes.forEach((c) => {
        next[c] = 'Sesuai';
      });
      return { ...prev, answers: next };
    });
  };

  const markExpressNA = () => {
    setForm((prev) => {
      const next = { ...prev.answers };
      EXPRESS_NA_CODES.forEach((c) => {
        next[c] = 'N/A';
      });
      return { ...prev, answers: next };
    });
  };

  // Compress & attach photo(s)
  const handleAddGalleryPhotos = async (files: FileList | null, tag = 'Umum', defaultCaption = '') => {
    if (!files || files.length === 0) return;
    setUploadingTag(tag);
    try {
      const newPhotos: PhotoItem[] = [];
      for (const file of Array.from(files)) {
        const dataUrl = await compressImageFile(file);
        newPhotos.push({
          id: uid('img'),
          dataUrl,
          caption: defaultCaption || (tag !== 'Umum' ? `Bukti poin ${tag}` : file.name.replace(/\.[^.]+$/, '')),
          tag,
          createdAt: new Date().toISOString(),
        });
      }
      setForm((prev) => ({ ...prev, photos: [...prev.photos, ...newPhotos] }));
    } catch {
      setErrorMsg('Gagal memproses foto. Pastikan file berupa gambar JPG/PNG/WebP.');
    } finally {
      setUploadingTag(null);
    }
  };

  const handleKerusakanPhoto = async (itemId: string, files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingTag(itemId);
    try {
      const dataUrl = await compressImageFile(files[0]);
      const photo: PhotoItem = {
        id: uid('kimg'),
        dataUrl,
        caption: 'Bukti Kerusakan Toko',
        tag: 'H.1 Kerusakan',
        createdAt: new Date().toISOString(),
      };
      setForm((prev) => ({
        ...prev,
        kerusakan: prev.kerusakan.map((k) => (k.id === itemId ? { ...k, photo } : k)),
      }));
    } catch {
      setErrorMsg('Gagal memproses foto kerusakan.');
    } finally {
      setUploadingTag(null);
    }
  };

  // Add row helpers
  const addSpgRow = () => {
    const row: SpgEvaluation = { id: uid('spg'), nama: '', sikap: 4, kerapian: 4, kecepatan: 4, pengetahuan: 4, catatan: '' };
    setForm((prev) => ({ ...prev, spgEvaluations: [...prev.spgEvaluations, row] }));
  };

  const addKerusakanRow = () => {
    const row: KerusakanItem = {
      id: uid('rsk'),
      barang: '',
      sejakKapan: '',
      sudahDilaporkan: 'Belum',
      statusPerbaikan: 'Open',
      catatan: '',
      photo: null,
    };
    setForm((prev) => ({ ...prev, kerusakan: [...prev.kerusakan, row] }));
  };

  const addKomplainRow = () => {
    const row: KomplainItem = { id: uid('kmp'), isi: '', jenis: 'Produk', sudahDitangani: 'Belum', catatan: '' };
    setForm((prev) => ({ ...prev, komplain: [...prev.komplain, row] }));
  };

  const addTrainingRow = () => {
    const row: TrainingItem = { id: uid('trn'), nama: '', mulaiTraining: '', penilaian: '', rekomendasi: 'Lanjut' };
    setForm((prev) => ({ ...prev, anakTraining: [...prev.anakTraining, row] }));
  };

  const addTemuanRow = () => {
    const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const row: TemuanUtamaItem = {
      id: uid('tmn'),
      kodePoin: '',
      temuan: '',
      tindakLanjut: '',
      pic: form.kepalaToko || 'Kepala Toko',
      batasWaktu: nextWeek,
      status: 'Open',
    };
    setForm((prev) => ({ ...prev, temuanUtama: [...prev.temuanUtama, row] }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!form.namaToko.trim()) {
      setErrorMsg('Nama Toko wajib diisi terlebih dahulu.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!form.tanggal) {
      setErrorMsg('Tanggal kunjungan wajib diisi.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (scoreSummary.filled === 0) {
      setErrorMsg('Silakan isi minimal beberapa poin ceklis A1–G12 sebelum menyimpan.');
      return;
    }

    setSaving(true);
    try {
      // Auto-register new store into Master Toko if user typed a brand-new store name!
      let autoStore: StoreMaster | undefined;
      let finalStoreId = form.storeId;
      const existingByName = stores.find((s) => s.nama.toLowerCase() === form.namaToko.trim().toLowerCase());
      if (existingByName) {
        finalStoreId = existingByName.id;
      } else {
        finalStoreId = uid('st');
        autoStore = {
          id: finalStoreId,
          kode: `BN-${String(stores.length + 1).padStart(3, '0')}`,
          nama: form.namaToko.trim(),
          area: form.area.trim() || 'Area Umum',
          areaManager: form.areaManager.trim(),
          kepalaToko: form.kepalaToko.trim(),
          tipe: 'Full Store (Roti + Kopi)',
          status: 'Aktif',
        };
      }

      const cleanRecord: AuditRecord = {
        ...form,
        storeId: finalStoreId,
        namaToko: form.namaToko.trim(),
        area: form.area.trim() || 'Area Umum',
        updatedAt: new Date().toISOString(),
        isDemo: false,
      };
      await onSave(cleanRecord, autoStore);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-28 lg:pb-12 max-w-5xl mx-auto">
      {/* Sticky Live Score & Progress Bar */}
      <div className="sticky top-[62px] sm:top-[74px] z-20 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-lg p-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img src="/buana-logo.jpg" alt="BUANA" className="w-10 h-10 rounded-full object-cover ring-2 ring-amber-400 shrink-0 hidden sm:block bg-black" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-amber-700 bg-amber-100 px-2 py-0.5 rounded-md">
                  {editingAudit ? `Edit ${form.auditCode}` : `Audit Baru • ${form.auditCode}`}
                </span>
                <span className="text-xs font-semibold text-slate-500">
                  {scoreSummary.filled}/54 poin terisi
                </span>
              </div>
              <p className="text-sm font-extrabold text-slate-900 truncate mt-0.5">
                {form.namaToko || 'Pilih atau ketik nama toko di bawah…'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="text-right">
              <div className="flex items-center justify-end gap-1.5">
                <span className="text-xs font-semibold text-slate-500">Skor Live:</span>
                <span className={`text-xl font-extrabold tabular-nums ${scoreTone.text}`}>
                  {scoreSummary.score !== null ? scoreSummary.score.toFixed(2) : '—'}
                </span>
              </div>
              <span className={`inline-block px-2 py-0.5 text-[10px] font-bold rounded-full border ${scoreTone.pill}`}>
                {scoreSummary.kategoriShort}
              </span>
            </div>

            {editingAudit && (
              <button
                type="button"
                onClick={onCancelEdit}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
              >
                Batal
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white text-xs sm:text-sm font-extrabold shadow-md shadow-emerald-600/25 transition disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Menyimpan…' : 'Simpan Audit'}
            </button>
          </div>
        </div>

        {/* Colorful Progress Bar & Quick Section Jump Pills */}
        <div className="mt-2.5 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-amber-400 via-emerald-500 to-blue-600 transition-all duration-300"
            style={{ width: `${Math.round((scoreSummary.filled / 54) * 100)}%` }}
          />
        </div>
        <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {AUDIT_SECTIONS.map((sec, i) => {
            const st = scoreSummary.sections[i];
            const complete = st.filled === sec.count;
            return (
              <a
                key={sec.code}
                href={`#sec-${sec.code}`}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap transition ${
                  complete
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {sec.code} ({st.filled}/{sec.count})
              </a>
            );
          })}
          <a href="#sec-H" className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">
            H. Kerusakan &amp; Komplain
          </a>
          <a href="#sec-FOTO" className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
            📷 Foto ({form.photos.length})
          </a>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 text-sm font-semibold flex items-center justify-between">
          <span>⚠️ {errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="text-rose-600 hover:text-rose-800">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* SECTION 0: IDENTITAS KUNJUNGAN */}
      <section className="rounded-3xl bg-white shadow-sm border border-slate-200/80 overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-[#1A120E] to-[#3B2618] text-white flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold">1. Identitas Kunjungan Toko</h2>
            <p className="text-xs text-stone-300">Pilih toko dari daftar atau ketik langsung nama toko baru (otomatis tersimpan ke Master Toko)</p>
          </div>
          <button
            type="button"
            onClick={markExpressNA}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-200 text-xs font-bold transition"
          >
            <Coffee className="w-3.5 h-3.5" />
            Outlet Express? Set Kopi &amp; Minuman = N/A
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Store picker if master stores exist */}
          {stores.length > 0 && (
            <label className="block md:col-span-2">
              <span className="text-xs font-bold text-slate-700">Pilih dari Master Toko (Opsional — atau ketik manual di bawah)</span>
              <select
                value={selectedMasterStore?.id || '__custom__'}
                onChange={(e) => handleSelectStore(e.target.value)}
                className="mt-1 w-full rounded-xl bg-amber-50/70 border border-amber-300 px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="__custom__">+ Ketik Nama Toko Baru Manual…</option>
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.kode} — {s.nama} ({s.area})
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block">
            <span className="text-xs font-bold text-slate-700">Nama Toko <span className="text-rose-500">*</span></span>
            <input
              type="text"
              required
              placeholder="Contoh: Buana Kemang"
              value={form.namaToko}
              onChange={(e) => setForm((p) => ({ ...p, namaToko: e.target.value }))}
              className="mt-1 w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </label>

          <label className="block">
            <span className="text-xs font-bold text-slate-700">Area / SPV Toko</span>
            <input
              type="text"
              list="audit-area-suggestions"
              placeholder="Pilih atau ketik nama SPV (mis. Taufiq Syahbani)"
              value={form.area}
              onChange={(e) => setForm((p) => ({ ...p, area: e.target.value }))}
              className="mt-1 w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            <datalist id="audit-area-suggestions">
              {existingAreas.map((a) => (
                <option key={a} value={a} />
              ))}
            </datalist>
          </label>

          <label className="block">
            <span className="text-xs font-bold text-slate-700">Tanggal Kunjungan <span className="text-rose-500">*</span></span>
            <input
              type="date"
              required
              value={form.tanggal}
              onChange={(e) => setForm((p) => ({ ...p, tanggal: e.target.value }))}
              className="mt-1 w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-bold text-slate-700">Jam Datang</span>
              <input
                type="time"
                value={form.jamDatang}
                onChange={(e) => setForm((p) => ({ ...p, jamDatang: e.target.value }))}
                className="mt-1 w-full rounded-xl bg-slate-50 border border-slate-300 px-3 py-2.5 text-sm font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-slate-700">Jam Pulang</span>
              <input
                type="time"
                value={form.jamPulang}
                onChange={(e) => setForm((p) => ({ ...p, jamPulang: e.target.value }))}
                className="mt-1 w-full rounded-xl bg-slate-50 border border-slate-300 px-3 py-2.5 text-sm font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-bold text-slate-700">Nama Audit SC</span>
            <input
              type="text"
              placeholder="Nama auditor yang berkunjung"
              value={form.namaAuditSC}
              onChange={(e) => setForm((p) => ({ ...p, namaAuditSC: e.target.value }))}
              className="mt-1 w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </label>

          <label className="block">
            <span className="text-xs font-bold text-slate-700">Kepala Toko yang Bertugas</span>
            <input
              type="text"
              placeholder="Nama kepala toko / shift leader"
              value={form.kepalaToko}
              onChange={(e) => setForm((p) => ({ ...p, kepalaToko: e.target.value }))}
              className="mt-1 w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </label>

          <label className="block">
            <span className="text-xs font-bold text-slate-700">Nama SPG/SPB yang Bertugas</span>
            <input
              type="text"
              placeholder="Contoh: Ayu, Bima"
              value={form.namaSpgBertugas}
              onChange={(e) => setForm((p) => ({ ...p, namaSpgBertugas: e.target.value }))}
              className="mt-1 w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </label>

          <label className="block">
            <span className="text-xs font-bold text-slate-700">Mengetahui, Area Manager</span>
            <input
              type="text"
              placeholder="Nama Area Manager"
              value={form.areaManager}
              onChange={(e) => setForm((p) => ({ ...p, areaManager: e.target.value }))}
              className="mt-1 w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </label>

          {/* Jenis Kunjungan Pills */}
          <div className="md:col-span-2">
            <span className="text-xs font-bold text-slate-700 block mb-2">Jenis Kunjungan</span>
            <div className="flex flex-wrap gap-2">
              {(['Rutin', 'Dadakan', 'Tindak lanjut temuan sebelumnya'] as VisitType[]).map((jt) => {
                const active = form.jenisKunjungan === jt;
                return (
                  <button
                    key={jt}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, jenisKunjungan: jt }))}
                    className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
                      active
                        ? 'bg-amber-500 text-slate-950 border-amber-600 shadow-sm'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {active ? '✓ ' : ''}
                    {jt}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Temuan Kunjungan Sebelumnya */}
          <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
            <div>
              <span className="text-xs font-bold text-slate-700 block mb-1.5">Temuan Kunjungan Sebelumnya</span>
              <select
                value={form.temuanSebelumnyaStatus}
                onChange={(e) => setForm((p) => ({ ...p, temuanSebelumnyaStatus: e.target.value as PrevFindingStatus }))}
                className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3 py-2.5 text-sm font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="N/A (Kunjungan Pertama)">N/A (Kunjungan Pertama)</option>
                <option value="Sudah diperbaiki semua">Sudah diperbaiki semua</option>
                <option value="Belum">Belum, yaitu…</option>
              </select>
            </div>
            <div>
              <span className="text-xs font-bold text-slate-700 block mb-1.5">Detail Temuan Belum Diperbaiki (Jika Belum)</span>
              <input
                type="text"
                placeholder="Tulis poin temuan sebelumnya yang belum selesai…"
                value={form.temuanSebelumnyaDetail}
                onChange={(e) => setForm((p) => ({ ...p, temuanSebelumnyaDetail: e.target.value }))}
                className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>
        </div>
      </section>

      {/* SECTIONS A THROUGH G (ALL 54 EXACT ITEMS — VIBRANT COLOR-CODED!) */}
      {AUDIT_SECTIONS.map((sec, secIdx) => {
        const secScore = scoreSummary.sections[secIdx];
        return (
          <section
            key={sec.code}
            id={`sec-${sec.code}`}
            className="scroll-mt-44 rounded-3xl bg-white shadow-sm border border-slate-200/80 overflow-hidden"
          >
            {/* Colorful Section Header */}
            <div className={`px-5 py-4 bg-gradient-to-r ${sec.headerGradient} text-white flex flex-wrap items-center justify-between gap-2`}>
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center text-base font-extrabold">
                  {sec.code}
                </span>
                <div>
                  <h2 className="text-base font-extrabold">{sec.title}</h2>
                  <p className="text-xs text-white/85">
                    {secScore.filled}/{sec.count} diisi • {secScore.sesuai} Sesuai • {secScore.tidak} Tidak • {secScore.na} N/A
                    {secScore.score !== null && ` • Skor: ${secScore.score.toFixed(2)}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => markSectionAllSesuai(sec.items.map((it) => it.code))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold transition"
              >
                <CheckCheck className="w-4 h-4" />
                Tandai Semua Sesuai
              </button>
            </div>

            {/* Items */}
            <div className="divide-y divide-slate-100">
              {sec.items.map((item) => {
                const val = form.answers[item.code] || '';
                const note = form.itemNotes[item.code] || '';
                const itemPhotos = form.photos.filter((p) => p.tag === item.code);

                return (
                  <div
                    key={item.code}
                    className={`p-4 transition ${
                      val === 'Tidak' ? 'bg-rose-50/40' : val === 'Sesuai' ? 'bg-emerald-50/20' : 'bg-white'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <span className={`px-2 py-1 rounded-lg text-xs font-extrabold border shrink-0 ${sec.badgeClass}`}>
                          {item.code}
                        </span>
                        <p className="text-sm font-semibold text-slate-800 leading-snug">{item.text}</p>
                      </div>

                      {/* Giant Tap-Friendly Sesuai / Tidak / N/A + Quick Photo Button */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setAnswer(item.code, 'Sesuai')}
                          className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-extrabold border transition ${
                            val === 'Sesuai'
                              ? 'bg-emerald-500 text-white border-emerald-600 shadow-sm'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          Sesuai
                        </button>
                        <button
                          type="button"
                          onClick={() => setAnswer(item.code, 'Tidak')}
                          className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-extrabold border transition ${
                            val === 'Tidak'
                              ? 'bg-rose-500 text-white border-rose-600 shadow-sm'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-rose-50 hover:text-rose-700'
                          }`}
                        >
                          <X className="w-3.5 h-3.5" />
                          Tidak
                        </button>
                        <button
                          type="button"
                          onClick={() => setAnswer(item.code, 'N/A')}
                          className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-bold border transition ${
                            val === 'N/A'
                              ? 'bg-slate-600 text-white border-slate-700 shadow-sm'
                              : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          <Minus className="w-3 h-3" />
                          N/A
                        </button>

                        {/* Quick Snap Photo right on any item! */}
                        <label
                          title={`Tambah foto bukti untuk ${item.code}`}
                          className="cursor-pointer inline-flex items-center justify-center p-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 transition"
                        >
                          <Camera className="w-4 h-4" />
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              handleAddGalleryPhotos(e.target.files, item.code, `${item.code}: ${item.shortLabel}`);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                    </div>

                    {/* Inline Note & Mini Photo Thumbnails */}
                    {(val === 'Tidak' || note || itemPhotos.length > 0) && (
                      <div className="mt-2.5 sm:pl-11 space-y-2">
                        <input
                          type="text"
                          placeholder={val === 'Tidak' ? `Wajib tulis catatan temuan untuk ${item.code}…` : 'Catatan tambahan (opsional)…'}
                          value={note}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              itemNotes: { ...p.itemNotes, [item.code]: e.target.value },
                            }))
                          }
                          className={`w-full rounded-xl px-3 py-2 text-xs font-medium border focus:outline-none focus:ring-2 ${
                            val === 'Tidak'
                              ? 'bg-white border-rose-300 focus:ring-rose-400 placeholder:text-rose-400'
                              : 'bg-slate-50 border-slate-200 focus:ring-amber-400'
                          }`}
                        />
                        {itemPhotos.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {itemPhotos.map((ph) => (
                              <div key={ph.id} className="relative group">
                                <img
                                  src={ph.dataUrl}
                                  alt={ph.caption}
                                  onClick={() => onPreviewPhoto(ph)}
                                  className="w-16 h-16 rounded-xl object-cover border border-slate-200 cursor-pointer hover:opacity-90"
                                />
                                <button
                                  type="button"
                                  onClick={() => setForm((p) => ({ ...p, photos: p.photos.filter((x) => x.id !== ph.id) }))}
                                  className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center shadow"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Special Sub-Block under D: Evaluasi Kerja SPG/SPB (1–5) */}
            {sec.code === 'D' && (
              <div className="p-5 bg-amber-50/50 border-t border-amber-200">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-amber-950">
                      Evaluasi Kerja SPG/SPB (Nilai 1–5: 1 = sangat kurang, 5 = sangat baik)
                    </h3>
                    <p className="text-xs text-amber-800/80">Klik tombol angka 1–5 untuk menilai setiap staf yang bertugas</p>
                  </div>
                  <button
                    type="button"
                    onClick={addSpgRow}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold shadow-sm transition"
                  >
                    <Plus className="w-4 h-4" />
                    Tambah SPG/SPB
                  </button>
                </div>

                {form.spgEvaluations.length === 0 ? (
                  <p className="text-xs text-amber-800/70 italic">Belum ada evaluasi staf ditambahkan. Klik &quot;Tambah SPG/SPB&quot; di kanan.</p>
                ) : (
                  <div className="space-y-3">
                    {form.spgEvaluations.map((ev) => {
                      const avg = ((ev.sikap + ev.kerapian + ev.kecepatan + ev.pengetahuan) / 4).toFixed(2);
                      return (
                        <div key={ev.id} className="rounded-2xl bg-white p-4 border border-amber-200 shadow-sm space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              placeholder="Nama SPG/SPB…"
                              value={ev.nama}
                              onChange={(e) =>
                                setForm((p) => ({
                                  ...p,
                                  spgEvaluations: p.spgEvaluations.map((x) => (x.id === ev.id ? { ...x, nama: e.target.value } : x)),
                                }))
                              }
                              className="flex-1 rounded-xl bg-slate-50 border border-slate-300 px-3 py-2 text-sm font-bold focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                            />
                            <span className="px-2.5 py-1 rounded-full bg-violet-100 text-violet-800 text-xs font-extrabold">
                              Avg: {avg}
                            </span>
                            <button
                              type="button"
                              onClick={() => setForm((p) => ({ ...p, spgEvaluations: p.spgEvaluations.filter((x) => x.id !== ev.id) }))}
                              className="p-2 rounded-lg text-rose-500 hover:bg-rose-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {(
                              [
                                ['sikap', 'Sikap'],
                                ['kerapian', 'Kerapian'],
                                ['kecepatan', 'Kecepatan'],
                                ['pengetahuan', 'Pengetahuan Produk'],
                              ] as const
                            ).map(([field, lbl]) => (
                              <div key={field}>
                                <span className="text-[11px] font-bold text-slate-600 block mb-1">{lbl}</span>
                                <div className="flex gap-1">
                                  {[1, 2, 3, 4, 5].map((n) => (
                                    <button
                                      key={n}
                                      type="button"
                                      onClick={() =>
                                        setForm((p) => ({
                                          ...p,
                                          spgEvaluations: p.spgEvaluations.map((x) => (x.id === ev.id ? { ...x, [field]: n } : x)),
                                        }))
                                      }
                                      className={`flex-1 py-1.5 rounded-lg text-xs font-extrabold border transition ${
                                        ev[field] === n
                                          ? 'bg-amber-500 text-slate-950 border-amber-600'
                                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-amber-50'
                                      }`}
                                    >
                                      {n}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>

                          <input
                            type="text"
                            placeholder="Catatan evaluasi staf (opsional)…"
                            value={ev.catatan}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                spgEvaluations: p.spgEvaluations.map((x) => (x.id === ev.id ? { ...x, catatan: e.target.value } : x)),
                              }))
                            }
                            className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Special Sub-Block under E: Catatan Stok untuk Mkt SC */}
            {sec.code === 'E' && (
              <div className="p-5 bg-sky-50/50 border-t border-sky-200">
                <label className="block">
                  <span className="text-xs font-extrabold text-sky-900">
                    Catatan Stok untuk Mkt SC (produk kurang, berlebih, atau sering sold out):
                  </span>
                  <textarea
                    rows={2}
                    placeholder="Contoh: Roti cokelat & abon sering sold out pukul 15.30; roti tawar berlebih…"
                    value={form.catatanStokMkt}
                    onChange={(e) => setForm((p) => ({ ...p, catatanStokMkt: e.target.value }))}
                    className="mt-1.5 w-full rounded-xl bg-white border border-sky-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </label>
              </div>
            )}
          </section>
        );
      })}

      {/* SECTION H: KERUSAKAN, KOMPLAIN, ANAK TRAINING */}
      <section id="sec-H" className="scroll-mt-44 rounded-3xl bg-white shadow-sm border border-slate-200/80 overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-rose-600 via-orange-600 to-amber-500 text-white">
          <h2 className="text-base font-extrabold">H. Kerusakan, Komplain &amp; Anak Training</h2>
          <p className="text-xs text-white/85">Bagian ini tidak dihitung dalam skor, tetapi wajib diisi bila ada</p>
        </div>

        <div className="p-5 space-y-6">
          {/* H.1 Kerusakan Toko */}
          <div className="rounded-2xl border border-rose-200 bg-rose-50/30 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-rose-600" />
                <h3 className="text-sm font-extrabold text-rose-950">Kerusakan Toko (Diteruskan ke SPV Toko)</h3>
              </div>
              <button
                type="button"
                onClick={addKerusakanRow}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Kerusakan
              </button>
            </div>
            {form.kerusakan.length === 0 ? (
              <p className="text-xs text-slate-500 italic">Tidak ada kerusakan dilaporkan.</p>
            ) : (
              <div className="space-y-3">
                {form.kerusakan.map((k) => (
                  <div key={k.id} className="rounded-xl bg-white p-3.5 border border-rose-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-start">
                    <input
                      type="text"
                      placeholder="Barang / bagian yang rusak…"
                      value={k.barang}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          kerusakan: p.kerusakan.map((x) => (x.id === k.id ? { ...x, barang: e.target.value } : x)),
                        }))
                      }
                      className="sm:col-span-4 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-semibold"
                    />
                    <input
                      type="text"
                      placeholder="Sejak kapan…"
                      value={k.sejakKapan}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          kerusakan: p.kerusakan.map((x) => (x.id === k.id ? { ...x, sejakKapan: e.target.value } : x)),
                        }))
                      }
                      className="sm:col-span-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs"
                    />
                    <select
                      value={k.sudahDilaporkan}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          kerusakan: p.kerusakan.map((x) => (x.id === k.id ? { ...x, sudahDilaporkan: e.target.value as 'Ya' | 'Belum' } : x)),
                        }))
                      }
                      className="sm:col-span-2 rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-2 text-xs font-bold"
                    >
                      <option value="Belum">Lapor: Belum</option>
                      <option value="Ya">Lapor: Ya</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Catatan…"
                      value={k.catatan}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          kerusakan: p.kerusakan.map((x) => (x.id === k.id ? { ...x, catatan: e.target.value } : x)),
                        }))
                      }
                      className="sm:col-span-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs"
                    />
                    <div className="sm:col-span-2 flex items-center justify-end gap-1.5">
                      {k.photo ? (
                        <img
                          src={k.photo.dataUrl}
                          alt="Foto kerusakan"
                          onClick={() => onPreviewPhoto(k.photo!)}
                          className="w-9 h-9 rounded-lg object-cover border border-rose-300 cursor-pointer"
                        />
                      ) : null}
                      <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold">
                        <Camera className="w-3.5 h-3.5" />
                        {k.photo ? 'Ganti' : 'Foto'}
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={(e) => {
                            handleKerusakanPhoto(k.id, e.target.files);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, kerusakan: p.kerusakan.filter((x) => x.id !== k.id) }))}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* H.2 Komplain Pelanggan */}
          <div className="rounded-2xl border border-orange-200 bg-orange-50/30 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <MessageSquareWarning className="w-4 h-4 text-orange-600" />
                <h3 className="text-sm font-extrabold text-orange-950">Komplain Pelanggan Sejak Kunjungan Terakhir</h3>
              </div>
              <button
                type="button"
                onClick={addKomplainRow}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Komplain
              </button>
            </div>
            {form.komplain.length === 0 ? (
              <p className="text-xs text-slate-500 italic">Tidak ada komplain pelanggan.</p>
            ) : (
              <div className="space-y-2.5">
                {form.komplain.map((k) => (
                  <div key={k.id} className="rounded-xl bg-white p-3 border border-orange-200 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      placeholder="Isi komplain pelanggan…"
                      value={k.isi}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          komplain: p.komplain.map((x) => (x.id === k.id ? { ...x, isi: e.target.value } : x)),
                        }))
                      }
                      className="sm:col-span-4 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-semibold"
                    />
                    <select
                      value={k.jenis}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          komplain: p.komplain.map((x) => (x.id === k.id ? { ...x, jenis: e.target.value as 'Produk' | 'Service' } : x)),
                        }))
                      }
                      className="sm:col-span-2 rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-2 text-xs font-bold"
                    >
                      <option value="Produk">Jenis: Produk</option>
                      <option value="Service">Jenis: Service</option>
                    </select>
                    <select
                      value={k.sudahDitangani}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          komplain: p.komplain.map((x) => (x.id === k.id ? { ...x, sudahDitangani: e.target.value as 'Ya' | 'Belum' } : x)),
                        }))
                      }
                      className="sm:col-span-2 rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-2 text-xs font-bold"
                    >
                      <option value="Belum">Ditangani: Belum</option>
                      <option value="Ya">Ditangani: Ya</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Catatan…"
                      value={k.catatan}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          komplain: p.komplain.map((x) => (x.id === k.id ? { ...x, catatan: e.target.value } : x)),
                        }))
                      }
                      className="sm:col-span-3 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, komplain: p.komplain.filter((x) => x.id !== k.id) }))}
                      className="sm:col-span-1 p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg justify-self-end"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* H.3 Anak Training */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/30 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-extrabold text-emerald-950">Anak Training (Untuk Penilaian Lanjutan)</h3>
              </div>
              <button
                type="button"
                onClick={addTrainingRow}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Training
              </button>
            </div>
            {form.anakTraining.length === 0 ? (
              <p className="text-xs text-slate-500 italic">Tidak ada anak training di toko ini.</p>
            ) : (
              <div className="space-y-2.5">
                {form.anakTraining.map((tr) => (
                  <div key={tr.id} className="rounded-xl bg-white p-3 border border-emerald-200 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      placeholder="Nama anak training…"
                      value={tr.nama}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          anakTraining: p.anakTraining.map((x) => (x.id === tr.id ? { ...x, nama: e.target.value } : x)),
                        }))
                      }
                      className="sm:col-span-3 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-semibold"
                    />
                    <input
                      type="date"
                      value={tr.mulaiTraining}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          anakTraining: p.anakTraining.map((x) => (x.id === tr.id ? { ...x, mulaiTraining: e.target.value } : x)),
                        }))
                      }
                      className="sm:col-span-2 rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-2 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Penilaian singkat…"
                      value={tr.penilaian}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          anakTraining: p.anakTraining.map((x) => (x.id === tr.id ? { ...x, penilaian: e.target.value } : x)),
                        }))
                      }
                      className="sm:col-span-4 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs"
                    />
                    <select
                      value={tr.rekomendasi}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          anakTraining: p.anakTraining.map((x) =>
                            x.id === tr.id ? { ...x, rekomendasi: e.target.value as TrainingItem['rekomendasi'] } : x
                          ),
                        }))
                      }
                      className="sm:col-span-2 rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-2 text-xs font-bold"
                    >
                      <option value="Lanjut">Lanjut</option>
                      <option value="Perpanjang">Perpanjang</option>
                      <option value="Tidak lanjut">Tidak lanjut</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, anakTraining: p.anakTraining.filter((x) => x.id !== tr.id) }))}
                      className="sm:col-span-1 p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg justify-self-end"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION I: LIVE REKAP SKOR & TEMUAN UTAMA */}
      <section className="rounded-3xl bg-white shadow-sm border border-slate-200/80 overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-slate-900 to-indigo-900 text-white flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold">I. Rekap Skor Otomatis &amp; Temuan Utama</h2>
            <p className="text-xs text-indigo-200">Rumus resmi: jumlah Sesuai ÷ (54 – jumlah N/A) × 100</p>
          </div>
          <span className={`px-3.5 py-1.5 rounded-full text-sm font-extrabold border tabular-nums ${scoreTone.pill}`}>
            {scoreSummary.score !== null ? `${scoreSummary.score.toFixed(2)} — ${scoreSummary.kategoriShort}` : 'Belum dinilai'}
          </span>
        </div>

        <div className="p-5 space-y-5">
          {/* Auto Score Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100 text-slate-700 font-bold">
                <tr>
                  <th className="px-3.5 py-2.5">Bagian</th>
                  <th className="px-3 py-2.5 text-center">Poin</th>
                  <th className="px-3 py-2.5 text-center text-emerald-700">Sesuai</th>
                  <th className="px-3 py-2.5 text-center text-rose-700">Tidak</th>
                  <th className="px-3 py-2.5 text-center text-slate-500">N/A</th>
                  <th className="px-3 py-2.5 text-center">Skor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scoreSummary.sections.map((s) => (
                  <tr key={s.code}>
                    <td className="px-3.5 py-2 font-semibold text-slate-800">{s.title}</td>
                    <td className="px-3 py-2 text-center text-slate-600">{s.totalPoints}</td>
                    <td className="px-3 py-2 text-center font-bold text-emerald-600">{s.sesuai}</td>
                    <td className="px-3 py-2 text-center font-bold text-rose-600">{s.tidak}</td>
                    <td className="px-3 py-2 text-center text-slate-500">{s.na}</td>
                    <td className="px-3 py-2 text-center font-extrabold text-slate-900 tabular-nums">
                      {s.score !== null ? s.score.toFixed(2) : 'N/A'}
                    </td>
                  </tr>
                ))}
                <tr className="bg-blue-50/70 font-extrabold text-slate-900">
                  <td className="px-3.5 py-2.5">TOTAL (54 POIN)</td>
                  <td className="px-3 py-2.5 text-center">54</td>
                  <td className="px-3 py-2.5 text-center text-emerald-700">{scoreSummary.sesuai}</td>
                  <td className="px-3 py-2.5 text-center text-rose-700">{scoreSummary.tidak}</td>
                  <td className="px-3 py-2.5 text-center text-slate-600">{scoreSummary.na}</td>
                  <td className="px-3 py-2.5 text-center text-base text-blue-700 tabular-nums">
                    {scoreSummary.score !== null ? scoreSummary.score.toFixed(2) : '—'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className={`rounded-2xl p-4 border ${scoreTone.pill}`}>
            <p className="text-xs font-extrabold uppercase tracking-wider">Tindakan Wajib Berdasarkan Skor:</p>
            <p className="text-sm font-bold mt-1">{scoreSummary.tindakan}</p>
          </div>

          {/* Temuan Utama & Tindak Lanjut */}
          <div className="pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-extrabold text-slate-900">Temuan Utama &amp; Tindak Lanjut</h3>
              </div>
              <button
                type="button"
                onClick={addTemuanRow}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Temuan Utama
              </button>
            </div>
            {form.temuanUtama.length === 0 ? (
              <p className="text-xs text-slate-500 italic">Klik &quot;Tambah Temuan Utama&quot; untuk mencatat action plan &amp; batas waktu perbaikan.</p>
            ) : (
              <div className="space-y-2.5">
                {form.temuanUtama.map((t) => (
                  <div key={t.id} className="rounded-xl bg-slate-50 p-3 border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      placeholder="Kode (mis. B8)"
                      value={t.kodePoin}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          temuanUtama: p.temuanUtama.map((x) => (x.id === t.id ? { ...x, kodePoin: e.target.value } : x)),
                        }))
                      }
                      className="sm:col-span-2 rounded-lg bg-white border border-slate-200 px-2.5 py-2 text-xs font-bold"
                    />
                    <input
                      type="text"
                      placeholder="Temuan utama…"
                      value={t.temuan}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          temuanUtama: p.temuanUtama.map((x) => (x.id === t.id ? { ...x, temuan: e.target.value } : x)),
                        }))
                      }
                      className="sm:col-span-3 rounded-lg bg-white border border-slate-200 px-2.5 py-2 text-xs font-semibold"
                    />
                    <input
                      type="text"
                      placeholder="Tindak lanjut…"
                      value={t.tindakLanjut}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          temuanUtama: p.temuanUtama.map((x) => (x.id === t.id ? { ...x, tindakLanjut: e.target.value } : x)),
                        }))
                      }
                      className="sm:col-span-3 rounded-lg bg-white border border-slate-200 px-2.5 py-2 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="PIC…"
                      value={t.pic}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          temuanUtama: p.temuanUtama.map((x) => (x.id === t.id ? { ...x, pic: e.target.value } : x)),
                        }))
                      }
                      className="sm:col-span-1 rounded-lg bg-white border border-slate-200 px-2 py-2 text-xs"
                    />
                    <input
                      type="date"
                      value={t.batasWaktu}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          temuanUtama: p.temuanUtama.map((x) => (x.id === t.id ? { ...x, batasWaktu: e.target.value } : x)),
                        }))
                      }
                      className="sm:col-span-2 rounded-lg bg-white border border-slate-200 px-2 py-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, temuanUtama: p.temuanUtama.filter((x) => x.id !== t.id) }))}
                      className="sm:col-span-1 p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg justify-self-end"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION FOTO: GALERI UPLOAD FOTO TEMUAN (AUTO-COMPRESSED!) */}
      <section id="sec-FOTO" className="scroll-mt-44 rounded-3xl bg-white shadow-sm border border-slate-200/80 overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <ImageIcon className="w-5 h-5" />
            <div>
              <h2 className="text-base font-extrabold">Galeri Foto Temuan &amp; Dokumentasi Toko</h2>
              <p className="text-xs text-white/90">Foto dari kamera HP otomatis dikompres jadi super ringan (~150 KB/foto)!</p>
            </div>
          </div>
          <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-slate-950 hover:bg-amber-50 text-xs font-extrabold shadow transition">
            <Camera className="w-4 h-4 text-orange-600" />
            {uploadingTag ? 'Mengompres foto…' : 'Ambil / Pilih Foto'}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              multiple
              className="hidden"
              onChange={(e) => {
                handleAddGalleryPhotos(e.target.files, 'Umum');
                e.target.value = '';
              }}
            />
          </label>
        </div>

        <div className="p-5 space-y-4">
          {/* Dropzone / Clickable Upload Card */}
          <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-amber-300 hover:border-amber-500 bg-amber-50/40 hover:bg-amber-50/80 p-6 text-center transition">
            <Camera className="w-8 h-8 text-amber-600 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-800">Klik di sini untuk pilih banyak foto sekaligus atau buka kamera HP</p>
            <p className="text-xs text-slate-500 mt-0.5">Mendukung JPG, PNG, WebP • Kompresi otomatis agar siap 100+ toko</p>
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                handleAddGalleryPhotos(e.target.files, 'Umum');
                e.target.value = '';
              }}
            />
          </label>

          {/* Photo Grid */}
          {form.photos.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {form.photos.map((ph) => (
                <div key={ph.id} className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50 shadow-sm">
                  <div className="relative aspect-[4/3] bg-slate-900 group">
                    <img
                      src={ph.dataUrl}
                      alt={ph.caption}
                      onClick={() => onPreviewPhoto(ph)}
                      className="w-full h-full object-cover cursor-pointer"
                    />
                    <div className="absolute top-2 left-2 flex items-center gap-1">
                      <span className="px-2 py-0.5 rounded-full bg-black/70 text-amber-300 text-[10px] font-bold">
                        {ph.tag || 'Foto'}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-black/70 text-white text-[10px] font-medium">
                        {ph.dataUrl.startsWith('http') ? 'Cloud ✓' : `${estimateDataUrlKB(ph.dataUrl)} KB`}
                      </span>
                    </div>
                    <div className="absolute top-2 right-2 flex gap-1">
                      <button
                        type="button"
                        onClick={() => onPreviewPhoto(ph)}
                        className="p-1.5 rounded-lg bg-black/70 hover:bg-black text-white"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, photos: p.photos.filter((x) => x.id !== ph.id) }))}
                        className="p-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="p-2.5">
                    <input
                      type="text"
                      placeholder="Tulis keterangan foto…"
                      value={ph.caption}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          photos: p.photos.map((x) => (x.id === ph.id ? { ...x, caption: e.target.value } : x)),
                        }))
                      }
                      className="w-full rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-400"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Optional Google Drive Link */}
          <label className="block pt-2 border-t border-slate-100">
            <span className="text-xs font-bold text-slate-700">Link Folder Foto Google Drive (Opsional — jika ingin lampirkan album tambahan)</span>
            <input
              type="url"
              placeholder="https://drive.google.com/drive/folders/…"
              value={form.driveLink}
              onChange={(e) => setForm((p) => ({ ...p, driveLink: e.target.value }))}
              className="mt-1 w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </label>
        </div>
      </section>

      {/* Final Big Submit Button */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
        {editingAudit && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="px-5 py-3 rounded-2xl border border-slate-300 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Batal Edit
          </button>
        )}
        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-600 hover:from-emerald-400 hover:to-cyan-500 text-white text-base font-extrabold shadow-xl shadow-emerald-600/25 transition disabled:opacity-50"
        >
          <Sparkles className="w-5 h-5" />
          {saving ? 'Menyimpan Data…' : 'Simpan Audit & Update Dashboard Otomatis'}
        </button>
      </div>
    </form>
  );
};
