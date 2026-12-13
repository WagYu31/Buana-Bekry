import React, { useMemo, useState } from 'react';
import { Store, Search, Plus, Trash2, Edit3, Check, X, Eye, Building2 } from 'lucide-react';
import { AuditRecord, StoreMaster, StoreType } from '../types';
import { computeAuditScore, formatDateID, getScoreTone } from '../lib/scoring';

interface StoresViewProps {
  stores: StoreMaster[];
  audits: AuditRecord[];
  onSaveStore: (store: StoreMaster) => Promise<void>;
  onDeleteStore: (id: string) => Promise<void>;
  onRenameArea: (oldArea: string, newArea: string) => Promise<void>;
  onViewReport: (audit: AuditRecord) => void;
  onEditAudit: (audit: AuditRecord) => void;
}

function heatCellClass(score: number | null): string {
  if (score === null) return 'bg-slate-50 text-slate-400';
  if (score >= 90) return 'bg-emerald-100 text-emerald-900 font-bold';
  if (score >= 85) return 'bg-emerald-50 text-emerald-800 font-semibold';
  if (score >= 70) return 'bg-amber-100 text-amber-900 font-bold';
  return 'bg-rose-100 text-rose-900 font-extrabold';
}

export const StoresView: React.FC<StoresViewProps> = ({
  stores,
  audits,
  onSaveStore,
  onDeleteStore,
  onRenameArea,
  onViewReport,
  onEditAudit,
}) => {
  const [subTab, setSubTab] = useState<'scorecard' | 'master'>('scorecard');
  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState('Semua');
  const [statusFilter, setStatusFilter] = useState<'Semua' | 'Baik' | 'Perlu' | 'Kurang'>('Semua');
  const [renameFrom, setRenameFrom] = useState('');
  const [renameTo, setRenameTo] = useState('');

  // Add/Edit store form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [kode, setKode] = useState('');
  const [nama, setNama] = useState('');
  const [area, setArea] = useState('');
  const [areaManager, setAreaManager] = useState('');
  const [kepalaToko, setKepalaToko] = useState('');
  const [tipe, setTipe] = useState<StoreType>('Full Store (Roti + Kopi)');
  const [status, setStatus] = useState<'Aktif' | 'Non-Aktif'>('Aktif');

  const resetStoreForm = () => {
    setEditingId(null);
    setKode('');
    setNama('');
    setArea('');
    setAreaManager('');
    setKepalaToko('');
    setTipe('Full Store (Roti + Kopi)');
    setStatus('Aktif');
  };

  const handleEditStore = (st: StoreMaster) => {
    setSubTab('master');
    setEditingId(st.id);
    setKode(st.kode);
    setNama(st.nama);
    setArea(st.area);
    setAreaManager(st.areaManager);
    setKepalaToko(st.kepalaToko);
    setTipe(st.tipe);
    setStatus(st.status);
  };

  const handleSubmitStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim()) return;
    const store: StoreMaster = {
      id: editingId || `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kode: kode.trim() || `BN-${String(stores.length + 1).padStart(3, '0')}`,
      nama: nama.trim(),
      area: area.trim() || 'Area Umum',
      areaManager: areaManager.trim(),
      kepalaToko: kepalaToko.trim(),
      tipe,
      status,
    };
    await onSaveStore(store);
    resetStoreForm();
  };

  // Build unified multi-store scorecard across all master stores + any ad-hoc audited stores
  const scorecard = useMemo(() => {
    const map = new Map<
      string,
      {
        kode: string;
        nama: string;
        area: string;
        areaManager: string;
        tipe: string;
        audits: { audit: AuditRecord; summary: ReturnType<typeof computeAuditScore> }[];
      }
    >();

    stores.forEach((st) => {
      map.set(st.nama.toLowerCase(), {
        kode: st.kode,
        nama: st.nama,
        area: st.area,
        areaManager: st.areaManager,
        tipe: st.tipe,
        audits: [],
      });
    });

    audits.forEach((a) => {
      const key = a.namaToko.toLowerCase();
      const summary = computeAuditScore(a.answers, a.spgEvaluations);
      if (!map.has(key)) {
        map.set(key, {
          kode: '—',
          nama: a.namaToko,
          area: a.area,
          areaManager: a.areaManager,
          tipe: 'Full Store (Roti + Kopi)',
          audits: [],
        });
      }
      map.get(key)!.audits.push({ audit: a, summary });
    });

    return Array.from(map.values()).map((entry) => {
      const sorted = [...entry.audits].sort((a, b) => b.audit.tanggal.localeCompare(a.audit.tanggal));
      const latest = sorted[0] || null;
      const validScores = sorted.map((x) => x.summary.score).filter((v): v is number => v !== null);
      const avgScore = validScores.length ? Math.round((validScores.reduce((a, b) => a + b, 0) / validScores.length) * 100) / 100 : null;
      const secStats = [0, 1, 2, 3, 4, 5, 6].map((idx) => {
        const vals = sorted.map((x) => x.summary.sections[idx].score).filter((v): v is number => v !== null);
        const score = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100 : null;
        const sesuai = sorted.reduce((acc, x) => acc + x.summary.sections[idx].sesuai, 0);
        const active = sorted.reduce((acc, x) => acc + (x.summary.sections[idx].totalPoints - x.summary.sections[idx].na), 0);
        return { score, sesuai, active };
      });
      const totalSesuai = sorted.reduce((acc, x) => acc + x.summary.sesuai, 0);
      const totalActive = sorted.reduce((acc, x) => acc + (54 - x.summary.na), 0);
      const openTemuan = sorted.reduce((acc, x) => acc + x.audit.temuanUtama.filter((t) => t.status !== 'Closed').length, 0);
      const rusakBelum = sorted.reduce((acc, x) => acc + x.audit.kerusakan.filter((k) => k.sudahDilaporkan === 'Belum').length, 0);
      const kompBelum = sorted.reduce((acc, x) => acc + x.audit.komplain.filter((k) => k.sudahDitangani === 'Belum').length, 0);

      return {
        ...entry,
        visits: sorted.length,
        latest,
        latestScore: latest?.summary.score ?? null,
        avgScore,
        totalSesuai,
        totalActive,
        secStats,
        openTemuan,
        rusakBelum,
        kompBelum,
      };
    });
  }, [stores, audits]);

  const areas = useMemo(() => Array.from(new Set(scorecard.map((s) => s.area).filter(Boolean))).sort(), [scorecard]);

  const filteredScorecard = useMemo(() => {
    return scorecard
      .filter((st) => {
        if (search && !`${st.nama} ${st.kode} ${st.area}`.toLowerCase().includes(search.toLowerCase())) return false;
        if (areaFilter !== 'Semua' && st.area !== areaFilter) return false;
        if (statusFilter === 'Baik' && (st.avgScore === null || st.avgScore < 85)) return false;
        if (statusFilter === 'Perlu' && (st.avgScore === null || st.avgScore < 70 || st.avgScore >= 85)) return false;
        if (statusFilter === 'Kurang' && (st.avgScore === null || st.avgScore >= 70)) return false;
        return true;
      })
      .sort((a, b) => (b.avgScore ?? -1) - (a.avgScore ?? -1));
  }, [scorecard, search, areaFilter, statusFilter]);

  return (
    <div className="space-y-5 pb-20 lg:pb-8">
      {/* Header */}
      <div className="rounded-3xl bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-700 text-white p-6 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center">
            <Store className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight">Daftar &amp; Evaluasi Seluruh Outlet</h1>
            <p className="text-xs text-sky-100 mt-0.5">
              Pemetaan skor kepatuhan per bagian (A–G), riwayat kunjungan, dan pengelolaan data master outlet
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl bg-black/20 p-1 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSubTab('scorecard')}
            className={`px-4 py-2 rounded-lg text-xs font-extrabold transition ${
              subTab === 'scorecard' ? 'bg-white text-blue-700 shadow' : 'text-white/85 hover:text-white'
            }`}
          >
            Heatmap Semua Toko ({scorecard.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('master')}
            className={`px-4 py-2 rounded-lg text-xs font-extrabold transition ${
              subTab === 'master' ? 'bg-white text-blue-700 shadow' : 'text-white/85 hover:text-white'
            }`}
          >
            + Kelola Master Toko ({stores.length})
          </button>
        </div>
      </div>

      {subTab === 'scorecard' ? (
        <div className="space-y-4">
          {/* Search & Filters */}
          <div className="rounded-2xl bg-white p-4 border border-slate-200 shadow-sm flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari nama toko, kode, atau area…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <select
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-sm font-semibold"
            >
              <option value="Semua">Semua Area</option>
              {areas.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            <div className="flex gap-1.5">
              {(
                [
                  ['Semua', 'Semua'],
                  ['Baik', 'Baik ≥85'],
                  ['Perlu', '70–84'],
                  ['Kurang', '<70'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setStatusFilter(k)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                    statusFilter === k ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {/* Mobile-First Executive Store Cards (zero horizontal scroll on phones!) */}
          <div className="md:hidden space-y-3">
            {filteredScorecard.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-xs text-slate-400">
                Belum ada toko yang cocok. Tambahkan toko di tab &quot;Kelola Master Toko&quot; atau langsung isi audit!
              </div>
            ) : (
              filteredScorecard.map((st) => {
                const tone = getScoreTone(st.avgScore);
                const secLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
                return (
                  <div
                    key={st.nama}
                    className="rounded-2xl bg-white border border-slate-200/90 shadow-sm p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-extrabold text-slate-900 text-base leading-tight truncate">{st.nama}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {st.kode} • {st.area}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {st.visits}x kunjungan • {st.latest ? formatDateID(st.latest.audit.tanggal) : 'Belum diaudit'}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className={`inline-block px-2.5 py-1 rounded-full text-sm font-extrabold border tabular-nums ${tone.pill}`}>
                          {st.avgScore !== null ? st.avgScore.toFixed(2) : '—'}
                        </span>
                        {st.avgScore !== null && st.totalActive > 0 && (
                          <span className="block text-[10px] font-semibold text-slate-500 mt-0.5 tabular-nums">
                            {st.totalSesuai}/{st.totalActive} poin
                          </span>
                        )}
                      </div>
                    </div>

                    {/* 7-Section Responsive Mini Heatmap Grid */}
                    <div className="grid grid-cols-4 gap-1.5">
                      {st.secStats.map((sec, i) => (
                        <div
                          key={secLetters[i]}
                          className={`rounded-xl px-2 py-1.5 text-center border border-slate-200/60 ${heatCellClass(sec.score)}`}
                        >
                          <span className="block text-[9px] font-extrabold uppercase opacity-70">{secLetters[i]}</span>
                          <span className="block text-[11px] font-extrabold tabular-nums leading-tight mt-0.5">
                            {sec.score !== null ? sec.score.toFixed(2) : '—'}
                          </span>
                          {sec.score !== null && (
                            <span className="block text-[9px] font-semibold opacity-65 tabular-nums">
                              {sec.sesuai}/{sec.active}
                            </span>
                          )}
                        </div>
                      ))}
                      {/* 8th slot: Temuan/H summary badge */}
                      <div className="rounded-xl px-2 py-1.5 text-center border border-slate-200/60 bg-slate-50 flex flex-col items-center justify-center">
                        <span className="block text-[9px] font-extrabold uppercase text-slate-400">Temuan</span>
                        {st.openTemuan === 0 && st.rusakBelum === 0 && st.kompBelum === 0 ? (
                          <span className="text-xs font-extrabold text-emerald-600 mt-0.5">✓ Aman</span>
                        ) : (
                          <span className="text-[10px] font-extrabold text-rose-600 mt-0.5">
                            {st.openTemuan + st.rusakBelum + st.kompBelum} Open
                          </span>
                        )}
                      </div>
                    </div>

                    {st.latest && (
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onEditAudit(st.latest!.audit)}
                          className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-extrabold border border-emerald-200/70 transition"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit / Foto
                        </button>
                        <button
                          type="button"
                          onClick={() => onViewReport(st.latest!.audit)}
                          className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-extrabold border border-blue-200/70 transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Laporan
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
            <div className="rounded-xl bg-slate-100/90 border border-slate-200 px-3.5 py-2.5 text-[11px] text-slate-600">
              <strong className="text-slate-800">Rumus Resmi:</strong> Skor Total = Total Sesuai ÷ (54 − N/A) × 100
            </div>
          </div>

          {/* Desktop & Tablet Heatmap Scorecard Table */}
          <div className="hidden md:block rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-900 text-white font-bold">
                  <tr>
                    <th className="px-4 py-3">Toko &amp; Area</th>
                    <th className="px-2.5 py-3 text-center">Visit</th>
                    <th className="px-2.5 py-3 text-center" title="Rumus Resmi: Total Sesuai ÷ (54 − N/A) × 100">
                      Skor Total
                    </th>
                    <th className="px-2 py-3 text-center">A</th>
                    <th className="px-2 py-3 text-center">B</th>
                    <th className="px-2 py-3 text-center">C</th>
                    <th className="px-2 py-3 text-center">D</th>
                    <th className="px-2 py-3 text-center">E</th>
                    <th className="px-2 py-3 text-center">F</th>
                    <th className="px-2 py-3 text-center">G</th>
                    <th className="px-2.5 py-3 text-center">Temuan / H</th>
                    <th className="px-3 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredScorecard.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="px-4 py-10 text-center text-slate-400">
                        Belum ada toko yang cocok. Tambahkan toko di tab &quot;Kelola Master Toko&quot; atau langsung isi audit!
                      </td>
                    </tr>
                  ) : (
                    filteredScorecard.map((st) => {
                      const tone = getScoreTone(st.avgScore);
                      return (
                        <tr key={st.nama} className="hover:bg-slate-50/70 transition">
                          <td className="px-4 py-3">
                            <p className="font-extrabold text-slate-900 text-sm">{st.nama}</p>
                            <p className="text-[11px] text-slate-500">
                              {st.kode} • {st.area} {st.latest ? `• Terakhir ${formatDateID(st.latest.audit.tanggal)}` : '• Belum diaudit'}
                            </p>
                          </td>
                          <td className="px-2.5 py-3 text-center font-bold text-slate-700">{st.visits}</td>
                          <td className="px-2.5 py-3 text-center">
                            <div className="flex flex-col items-center">
                              <span className={`inline-block px-2.5 py-0.5 rounded-full font-extrabold border tabular-nums ${tone.pill}`}>
                                {st.avgScore !== null ? st.avgScore.toFixed(2) : '—'}
                              </span>
                              {st.avgScore !== null && st.totalActive > 0 && (
                                <span className="text-[10px] font-semibold text-slate-500 mt-1 tabular-nums">
                                  {st.totalSesuai}/{st.totalActive} poin
                                </span>
                              )}
                            </div>
                          </td>
                          {st.secStats.map((sec, i) => (
                            <td
                              key={i}
                              className={`px-2 py-2.5 text-center ${heatCellClass(sec.score)}`}
                              title={sec.score !== null ? `${sec.sesuai} Sesuai dari ${sec.active} poin aktif (${sec.score.toFixed(2)}%)` : 'Belum dinilai'}
                            >
                              {sec.score !== null ? (
                                <div className="flex flex-col items-center leading-tight">
                                  <span className="tabular-nums">{sec.score.toFixed(2)}</span>
                                  <span className="text-[10px] font-semibold opacity-65 tabular-nums mt-0.5">
                                    {sec.sesuai}/{sec.active}
                                  </span>
                                </div>
                              ) : (
                                '—'
                              )}
                            </td>
                          ))}
                          <td className="px-2.5 py-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              {st.openTemuan > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold" title="Temuan Open">
                                  T:{st.openTemuan}
                                </span>
                              )}
                              {st.rusakBelum > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-bold" title="Kerusakan Belum Lapor">
                                  R:{st.rusakBelum}
                                </span>
                              )}
                              {st.kompBelum > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 font-bold" title="Komplain Belum Ditangani">
                                  K:{st.kompBelum}
                                </span>
                              )}
                              {st.openTemuan === 0 && st.rusakBelum === 0 && st.kompBelum === 0 && (
                                <span className="text-emerald-600 font-bold">✓</span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right">
                            {st.latest && (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onEditAudit(st.latest!.audit)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold transition"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  Edit / Foto
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onViewReport(st.latest!.audit)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold transition"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  Laporan
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
              <span>
                <strong className="text-slate-800">Rumus Resmi Audit SC:</strong> Skor Total = Total Poin Sesuai ÷ (54 − N/A) × 100{' '}
                <span className="text-slate-400">(bukan rata-rata kolom A–G)</span>
              </span>
              <span className="text-slate-500">
                Angka kecil di bawah skor (mis. <strong>49/50</strong> atau <strong>2/3</strong>) = jumlah poin Sesuai / poin aktif
              </span>
            </div>
          </div>
        </div>
      ) : (
        /* Master Store Manager */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleSubmitStore} className="lg:col-span-5 rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-3.5 h-fit">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-600" />
                {editingId ? 'Edit Data Toko' : 'Tambah Toko Baru'}
              </h2>
              {editingId && (
                <button type="button" onClick={resetStoreForm} className="text-xs font-bold text-slate-500 hover:text-slate-700 flex items-center gap-1">
                  <X className="w-3.5 h-3.5" /> Batal
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <label className="col-span-1 block">
                <span className="text-xs font-bold text-slate-600">Kode</span>
                <input
                  type="text"
                  placeholder={`BN-${String(stores.length + 1).padStart(3, '0')}`}
                  value={kode}
                  onChange={(e) => setKode(e.target.value)}
                  className="mt-1 w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-sm font-semibold"
                />
              </label>
              <label className="col-span-2 block">
                <span className="text-xs font-bold text-slate-600">Nama Toko *</span>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Buana Kemang"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  className="mt-1 w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-sm font-semibold"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-xs font-bold text-slate-600">Area / SPV Toko</span>
              <input
                type="text"
                list="master-area-list"
                placeholder="Contoh: Taufiq Syahbani"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="mt-1 w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-sm font-semibold"
              />
              <datalist id="master-area-list">
                {areas.map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="text-xs font-bold text-slate-600">Area Manager</span>
                <input
                  type="text"
                  placeholder="Nama AM"
                  value={areaManager}
                  onChange={(e) => setAreaManager(e.target.value)}
                  className="mt-1 w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-slate-600">Kepala Toko</span>
                <input
                  type="text"
                  placeholder="Nama Kepala Toko"
                  value={kepalaToko}
                  onChange={(e) => setKepalaToko(e.target.value)}
                  className="mt-1 w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="text-xs font-bold text-slate-600">Tipe Outlet</span>
                <select
                  value={tipe}
                  onChange={(e) => setTipe(e.target.value as StoreType)}
                  className="mt-1 w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-bold"
                >
                  <option value="Full Store (Roti + Kopi)">Full Store (Roti + Kopi)</option>
                  <option value="Express (Roti Only)">Express (Roti Only)</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-bold text-slate-600">Status</span>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'Aktif' | 'Non-Aktif')}
                  className="mt-1 w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-bold"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Non-Aktif">Non-Aktif</option>
                </select>
              </label>
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-extrabold shadow transition"
            >
              {editingId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {editingId ? 'Simpan Perubahan Toko' : 'Tambahkan ke Daftar Toko'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            {/* Tool Rapikan / Gabung Nama Area (SPV) jika ada typo */}
            {areas.length > 0 && (
              <div className="rounded-2xl bg-amber-50/80 border border-amber-200 p-4 space-y-2.5">
                <h3 className="text-xs font-extrabold text-amber-950 uppercase tracking-wider">
                  ✏️ Rapikan / Gabung Nama Area (SPV) Jika Ada Typo
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <select
                    value={renameFrom}
                    onChange={(e) => setRenameFrom(e.target.value)}
                    className="sm:col-span-4 rounded-xl bg-white border border-amber-300 px-2.5 py-2 text-xs font-bold"
                  >
                    <option value="">Pilih nama salah…</option>
                    {areas.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    list="master-area-list"
                    placeholder="Ganti jadi nama benar (mis. Taufiq Syahbani)…"
                    value={renameTo}
                    onChange={(e) => setRenameTo(e.target.value)}
                    className="sm:col-span-5 rounded-xl bg-white border border-amber-300 px-3 py-2 text-xs font-semibold"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!renameFrom || !renameTo.trim()) return;
                      await onRenameArea(renameFrom, renameTo);
                      setRenameFrom('');
                      setRenameTo('');
                    }}
                    className="sm:col-span-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold py-2 transition"
                  >
                    Gabung / Ubah
                  </button>
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Daftar Master Toko ({stores.length})</h3>
              <span className="text-xs text-slate-500">Siap 100+ toko</span>
            </div>
            <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
              {stores.length === 0 ? (
                <p className="p-8 text-center text-xs text-slate-400">
                  Belum ada master toko. Tambahkan lewat formulir di samping — atau langsung input audit (toko otomatis terdaftar!).
                </p>
              ) : (
                stores.map((st) => (
                  <div key={st.id} className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700">{st.kode}</span>
                        <p className="text-sm font-bold text-slate-900 truncate">{st.nama}</p>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            st.status === 'Aktif' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {st.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {st.area} • AM: {st.areaManager || '-'} • {st.tipe}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditStore(st)}
                        className="p-2 rounded-lg text-blue-600 hover:bg-blue-50"
                        title="Edit toko"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteStore(st.id)}
                        className="p-2 rounded-lg text-rose-500 hover:bg-rose-50"
                        title="Hapus toko"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
