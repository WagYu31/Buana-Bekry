import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  PieChart,
  Pie,
  Cell,
  ComposedChart,
  Line,
} from 'recharts';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  AlertTriangle,
  Flame,
  Star,
  SlidersHorizontal,
  Calendar,
  MapPin,
  Store,
  ClipboardList,
  ChevronDown,
  RotateCcw,
  PlusCircle,
  FileSpreadsheet,
  Trophy,
  AlertOctagon,
  Eye,
  Wrench,
  MessageSquareWarning,
  GraduationCap,
} from 'lucide-react';
import { AUDIT_SECTIONS, ALL_CHECKLIST_ITEMS } from '../data/checklist';
import { AuditRecord, StoreMaster } from '../types';
import { computeAuditScore, formatDateID, formatMonthLabel, getScoreTone, isOverdue } from '../lib/scoring';

interface DashboardViewProps {
  stores: StoreMaster[];
  audits: AuditRecord[];
  onStartAudit: () => void;
  onImportExcel: (file: File) => Promise<{ ok: boolean; message: string }>;
  onViewReport: (audit: AuditRecord) => void;
  onOpenHistory: () => void;
}

const AREA_COLORS = ['#6366F1', '#0EA5E9', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6', '#14B8A6', '#F97316'];

export const DashboardView: React.FC<DashboardViewProps> = ({
  stores,
  audits,
  onStartAudit,
  onImportExcel,
  onViewReport,
  onOpenHistory,
}) => {
  const [filterMonth, setFilterMonth] = useState<string>('Semua');
  const [filterArea, setFilterArea] = useState<string>('Semua');
  const [filterStore, setFilterStore] = useState<string>('Semua');
  const [filterJenis, setFilterJenis] = useState<string>('Semua');
  const [importing, setImporting] = useState(false);

  const handleExcelPick = async (files: FileList | null) => {
    if (!files || !files[0]) return;
    setImporting(true);
    try {
      await onImportExcel(files[0]);
    } finally {
      setImporting(false);
    }
  };

  // Pre-compute score summaries for all audits
  const scoredAudits = useMemo(
    () =>
      audits.map((a) => ({
        audit: a,
        summary: computeAuditScore(a.answers, a.spgEvaluations),
      })),
    [audits]
  );

  // Filter options dynamically derived from real data
  const monthOptions = useMemo(() => {
    const set = new Set<string>();
    audits.forEach((a) => {
      if (a.tanggal) set.add(a.tanggal.slice(0, 7));
    });
    return Array.from(set).sort();
  }, [audits]);

  const areaOptions = useMemo(() => {
    const set = new Set<string>();
    stores.forEach((s) => s.area && set.add(s.area));
    audits.forEach((a) => a.area && set.add(a.area));
    return Array.from(set).sort();
  }, [stores, audits]);

  const storeOptions = useMemo(() => {
    const set = new Set<string>();
    stores.forEach((s) => s.nama && set.add(s.nama));
    audits.forEach((a) => a.namaToko && set.add(a.namaToko));
    return Array.from(set).sort();
  }, [stores, audits]);

  // Filtered datasets
  const filtered = useMemo(() => {
    return scoredAudits.filter(({ audit }) => {
      if (filterMonth !== 'Semua' && audit.tanggal.slice(0, 7) !== filterMonth) return false;
      if (filterArea !== 'Semua' && audit.area !== filterArea) return false;
      if (filterStore !== 'Semua' && audit.namaToko !== filterStore) return false;
      if (filterJenis !== 'Semua' && audit.jenisKunjungan !== filterJenis) return false;
      return true;
    });
  }, [scoredAudits, filterMonth, filterArea, filterStore, filterJenis]);

  // Trend dataset ignores month filter so line chart stays multi-month!
  const filteredNoMonth = useMemo(() => {
    return scoredAudits.filter(({ audit }) => {
      if (filterArea !== 'Semua' && audit.area !== filterArea) return false;
      if (filterStore !== 'Semua' && audit.namaToko !== filterStore) return false;
      if (filterJenis !== 'Semua' && audit.jenisKunjungan !== filterJenis) return false;
      return true;
    });
  }, [scoredAudits, filterArea, filterStore, filterJenis]);

  // Aggregate KPIs & Chart Data
  const metrics = useMemo(() => {
    const validScores = filtered.map((f) => f.summary.score).filter((v): v is number => v !== null);
    const avgScore = validScores.length ? Math.round((validScores.reduce((a, b) => a + b, 0) / validScores.length) * 100) / 100 : 0;
    const countBaik = validScores.filter((s) => s >= 85).length;
    const countPerlu = validScores.filter((s) => s >= 70 && s < 85).length;
    const countKurang = validScores.filter((s) => s < 70).length;
    const pctKPI = validScores.length ? Math.round((countBaik / validScores.length) * 10000) / 100 : 0;

    const uniqueAuditedStores = new Set(filtered.map((f) => f.audit.namaToko)).size;
    const totalActiveStores = Math.max(stores.filter((s) => s.status === 'Aktif').length, uniqueAuditedStores);

    const spgScores = filtered.map((f) => f.summary.avgSpg).filter((v): v is number => v !== null);
    const avgSpg = spgScores.length ? Math.round((spgScores.reduce((a, b) => a + b, 0) / spgScores.length) * 100) / 100 : 0;
    const totalSpgEvaluated = filtered.reduce((acc, f) => acc + f.audit.spgEvaluations.filter((e) => e.nama.trim()).length, 0);

    let temuanOpen = 0;
    let temuanOverdue = 0;
    let temuanClosed = 0;
    let rusakBelum = 0;
    let rusakSudah = 0;
    let kompProdukBelum = 0;
    let kompServiceBelum = 0;
    let trainLanjut = 0;
    let trainPerpanjang = 0;
    let trainTidak = 0;

    filtered.forEach(({ audit }) => {
      audit.temuanUtama.forEach((t) => {
        if (t.status === 'Closed') temuanClosed++;
        else {
          temuanOpen++;
          if (isOverdue(t.batasWaktu, t.status)) temuanOverdue++;
        }
      });
      audit.kerusakan.forEach((k) => {
        if (k.sudahDilaporkan === 'Belum') rusakBelum++;
        else rusakSudah++;
      });
      audit.komplain.forEach((k) => {
        if (k.sudahDitangani === 'Belum') {
          if (k.jenis === 'Produk') kompProdukBelum++;
          else kompServiceBelum++;
        }
      });
      audit.anakTraining.forEach((tr) => {
        if (tr.rekomendasi === 'Lanjut') trainLanjut++;
        else if (tr.rekomendasi === 'Perpanjang') trainPerpanjang++;
        else trainTidak++;
      });
    });

    // Chart 1: Monthly Trend
    const monthMap = new Map<string, number[]>();
    filteredNoMonth.forEach(({ audit, summary }) => {
      if (summary.score === null || !audit.tanggal) return;
      const ym = audit.tanggal.slice(0, 7);
      const arr = monthMap.get(ym) || [];
      arr.push(summary.score);
      monthMap.set(ym, arr);
    });
    const monthlyTrend = Array.from(monthMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([ym, vals]) => ({
        month: formatMonthLabel(ym),
        ym,
        avg: Math.round((vals.reduce((x, y) => x + y, 0) / vals.length) * 100) / 100,
        visits: vals.length,
        target: 85,
      }));

    // Chart 2: Section A-G Averages
    const sectionChart = AUDIT_SECTIONS.map((sec, idx) => {
      const vals = filtered.map((f) => f.summary.sections[idx].score).filter((v): v is number => v !== null);
      const totalTidak = filtered.reduce((acc, f) => acc + f.summary.sections[idx].tidak, 0);
      const avg = vals.length ? Math.round((vals.reduce((x, y) => x + y, 0) / vals.length) * 100) / 100 : 0;
      return {
        code: sec.code,
        name: sec.shortTitle,
        fullTitle: sec.title,
        points: sec.count,
        avg,
        tidak: totalTidak,
        color: sec.hex,
        evaluated: vals.length > 0,
      };
    });

    // Chart 3: Donut KPI Distribution
    const kpiDonut = [
      { name: 'Baik (85–100)', value: countBaik, color: '#10B981' },
      { name: 'Perlu Perbaikan (70–84)', value: countPerlu, color: '#F59E0B' },
      { name: 'Kurang (<70)', value: countKurang, color: '#EF4444' },
    ];

    // Chart 4: Area / SPV Comparison
    const areaMap = new Map<string, number[]>();
    filtered.forEach(({ audit, summary }) => {
      if (!audit.area || summary.score === null) return;
      const arr = areaMap.get(audit.area) || [];
      arr.push(summary.score);
      areaMap.set(audit.area, arr);
    });
    const areaChart = Array.from(areaMap.entries())
      .map(([area, vals], idx) => ({
        area: area.length > 20 ? area.slice(0, 19) + '…' : area,
        fullArea: area,
        avg: Math.round((vals.reduce((x, y) => x + y, 0) / vals.length) * 100) / 100,
        visits: vals.length,
        target: 85,
        color: AREA_COLORS[idx % AREA_COLORS.length],
      }))
      .sort((a, b) => b.avg - a.avg);

    // Chart 5: Top 8 Failing Checklist Items (Pareto)
    const paretoChart = ALL_CHECKLIST_ITEMS.map((item) => {
      let tidak = 0;
      let assessed = 0;
      filtered.forEach(({ audit }) => {
        const val = audit.answers[item.code];
        if (val === 'Tidak') {
          tidak++;
          assessed++;
        } else if (val === 'Sesuai') {
          assessed++;
        }
      });
      return {
        code: item.code,
        label: `${item.code} - ${item.shortLabel}`,
        fullText: item.text,
        tidak,
        pctFail: assessed > 0 ? Math.round((tidak / assessed) * 100) : 0,
      };
    })
      .filter((x) => x.tidak > 0)
      .sort((a, b) => b.tidak - a.tidak || b.pctFail - a.pctFail)
      .slice(0, 8);

    // Store Rankings (Best & Worst)
    const storeMap = new Map<string, { nama: string; area: string; scores: number[]; latestAudit: AuditRecord }>();
    filtered.forEach(({ audit, summary }) => {
      if (summary.score === null) return;
      const cur = storeMap.get(audit.namaToko);
      if (!cur) {
        storeMap.set(audit.namaToko, { nama: audit.namaToko, area: audit.area, scores: [summary.score], latestAudit: audit });
      } else {
        cur.scores.push(summary.score);
        if (audit.tanggal >= cur.latestAudit.tanggal) cur.latestAudit = audit;
      }
    });
    const storeRankings = Array.from(storeMap.values()).map((st) => ({
      nama: st.nama,
      area: st.area,
      visits: st.scores.length,
      avg: Math.round((st.scores.reduce((x, y) => x + y, 0) / st.scores.length) * 100) / 100,
      latestAudit: st.latestAudit,
    }));
    const topStores = [...storeRankings].sort((a, b) => b.avg - a.avg).slice(0, 8);
    const bottomStores = [...storeRankings].sort((a, b) => a.avg - b.avg).slice(0, 8);

    return {
      totalVisits: filtered.length,
      avgScore,
      countBaik,
      countPerlu,
      countKurang,
      pctKPI,
      uniqueAuditedStores,
      totalActiveStores,
      avgSpg,
      totalSpgEvaluated,
      temuanOpen,
      temuanOverdue,
      temuanClosed,
      rusakBelum,
      rusakSudah,
      kompProdukBelum,
      kompServiceBelum,
      trainLanjut,
      trainPerpanjang,
      trainTidak,
      monthlyTrend,
      sectionChart,
      kpiDonut,
      areaChart,
      paretoChart,
      topStores,
      bottomStores,
    };
  }, [filtered, filteredNoMonth, stores]);

  const hasActiveFilters = filterMonth !== 'Semua' || filterArea !== 'Semua' || filterStore !== 'Semua' || filterJenis !== 'Semua';
  const resetFilters = () => {
    setFilterMonth('Semua');
    setFilterArea('Semua');
    setFilterStore('Semua');
    setFilterJenis('Semua');
  };

  return (
    <div className="space-y-6 pb-20 lg:pb-8">
      {/* Executive Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#1A120E] via-[#2D1F16] to-[#3E2716] text-white p-6 sm:p-7 shadow-xl border border-amber-500/20">
        <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-amber-500/15 blur-3xl pointer-events-none" />
        <div className="absolute left-1/3 -bottom-16 w-64 h-64 rounded-full bg-orange-500/10 blur-3xl pointer-events-none" />

        <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src="/buana-logo.jpg"
              alt="BUANA Bakery & Coffee"
              className="w-16 h-16 rounded-full object-cover ring-2 ring-amber-400 shadow-lg bg-black shrink-0"
            />
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-[11px] font-bold uppercase tracking-[0.14em] mb-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Audit Operasional • Audit SC
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                BUANA Bakery &amp; Coffee
              </h1>
              <p className="text-xs sm:text-sm text-stone-300/95 mt-0.5 leading-relaxed">
                Pemantauan Kepatuhan Standar Operasional &amp; Kualitas Layanan Outlet • Target KPI ≥ 85
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
            <label className="cursor-pointer inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs sm:text-sm font-bold transition">
              <FileSpreadsheet className="w-4 h-4" />
              {importing ? 'Mengimpor…' : 'Import Excel (.xlsx)'}
              <input
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={(e) => {
                  handleExcelPick(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
            <button
              type="button"
              onClick={onStartAudit}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-xs sm:text-sm font-extrabold shadow-lg shadow-amber-900/40 transition"
            >
              <PlusCircle className="w-4 h-4" />
              Isi Audit Toko Baru
            </button>
          </div>
        </div>
      </div>

      {/* Empty Welcome Hero when 0 audits exist */}
      {audits.length === 0 && (
        <div className="rounded-3xl bg-white border-2 border-dashed border-amber-300 p-8 sm:p-10 text-center shadow-sm">
          <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-amber-100 to-orange-100 flex items-center justify-center mb-4 ring-4 ring-amber-50">
            <img src="/buana-logo.jpg" alt="BUANA" className="w-16 h-16 rounded-full object-cover" />
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            Selamat Datang di Portal Audit BUANA Bakery &amp; Coffee
          </h2>
          <p className="text-sm text-slate-600 max-w-xl mx-auto mt-2 leading-relaxed">
            Sudah terlanjur mengisi data di file Excel? Langsung <strong>Import file Excel (.xlsx)</strong> di bawah ini tanpa perlu ketik ulang — atau mulai input kunjungan baru!
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <label className="cursor-pointer inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-sm shadow-lg shadow-blue-600/25 transition">
              <FileSpreadsheet className="w-5 h-5" />
              {importing ? 'Sedang Membaca Excel…' : 'Import Data dari Excel (.xlsx)'}
              <input
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={(e) => {
                  handleExcelPick(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
            <button
              type="button"
              onClick={onStartAudit}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-bold text-sm shadow-lg shadow-emerald-600/25 transition"
            >
              <PlusCircle className="w-5 h-5" />
              Mulai Input Audit Baru
            </button>
          </div>
        </div>
      )}

      {/* Apple-Grade Executive Filter Ribbon */}
      {(() => {
        const activeCount = [filterMonth, filterArea, filterStore, filterJenis].filter((v) => v !== 'Semua').length;
        return (
          <div className="rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/80 shadow-[0_2px_18px_rgba(15,23,42,0.04)] overflow-hidden">
            {/* Compact Header Bar */}
            <div className="px-4 py-2.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-slate-50/80 via-white to-amber-50/30">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-sm shadow-amber-500/20">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold tracking-tight text-slate-800">
                    Filter Periode &amp; Outlet
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 tabular-nums">
                    {metrics.totalVisits} kunjungan ditampilkan
                  </span>
                  {activeCount > 0 && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200/80">
                      {activeCount} filter aktif
                    </span>
                  )}
                </div>
              </div>

              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200/70 px-3 py-1 rounded-full transition"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset Filter
                </button>
              ) : (
                <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Menampilkan seluruh data aktif
                </span>
              )}
            </div>

            {/* 4 Sculpted Filter Tiles */}
            <div className="p-3 bg-slate-50/50 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {/* 1. Periode / Bulan */}
              <label
                className={`group relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer ${
                  filterMonth !== 'Semua'
                    ? 'bg-sky-50/50 border-sky-300 ring-1 ring-sky-200/70 shadow-sm'
                    : 'bg-white border-slate-200/90 hover:border-slate-300 shadow-[0_1px_2px_rgba(15,23,42,0.03)]'
                } focus-within:border-sky-400 focus-within:ring-2 focus-within:ring-sky-500/20`}
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    filterMonth !== 'Semua'
                      ? 'bg-sky-500 text-white shadow-sm shadow-sky-500/30'
                      : 'bg-sky-50 text-sky-600 group-hover:bg-sky-100'
                  }`}
                >
                  <Calendar className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1 pr-5">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 leading-none">
                    Periode / Bulan
                  </span>
                  <select
                    value={filterMonth}
                    onChange={(e) => setFilterMonth(e.target.value)}
                    className="mt-1 w-full appearance-none bg-transparent text-[13px] font-bold text-slate-900 focus:outline-none cursor-pointer truncate"
                  >
                    <option value="Semua">Semua Bulan</option>
                    {monthOptions.map((m) => (
                      <option key={m} value={m}>
                        {formatMonthLabel(m)}
                      </option>
                    ))}
                  </select>
                </div>
                <ChevronDown className="w-4 h-4 text-slate-400 group-hover:text-slate-600 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 transition-colors" />
              </label>

              {/* 2. Area / SPV Toko */}
              <label
                className={`group relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer ${
                  filterArea !== 'Semua'
                    ? 'bg-violet-50/50 border-violet-300 ring-1 ring-violet-200/70 shadow-sm'
                    : 'bg-white border-slate-200/90 hover:border-slate-300 shadow-[0_1px_2px_rgba(15,23,42,0.03)]'
                } focus-within:border-violet-400 focus-within:ring-2 focus-within:ring-violet-500/20`}
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    filterArea !== 'Semua'
                      ? 'bg-violet-500 text-white shadow-sm shadow-violet-500/30'
                      : 'bg-violet-50 text-violet-600 group-hover:bg-violet-100'
                  }`}
                >
                  <MapPin className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1 pr-5">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 leading-none">
                    Area / SPV Toko
                  </span>
                  <select
                    value={filterArea}
                    onChange={(e) => setFilterArea(e.target.value)}
                    className="mt-1 w-full appearance-none bg-transparent text-[13px] font-bold text-slate-900 focus:outline-none cursor-pointer truncate"
                  >
                    <option value="Semua">Semua Area / SPV</option>
                    {areaOptions.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
                <ChevronDown className="w-4 h-4 text-slate-400 group-hover:text-slate-600 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 transition-colors" />
              </label>

              {/* 3. Nama Toko */}
              <label
                className={`group relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer ${
                  filterStore !== 'Semua'
                    ? 'bg-emerald-50/50 border-emerald-300 ring-1 ring-emerald-200/70 shadow-sm'
                    : 'bg-white border-slate-200/90 hover:border-slate-300 shadow-[0_1px_2px_rgba(15,23,42,0.03)]'
                } focus-within:border-emerald-400 focus-within:ring-2 focus-within:ring-emerald-500/20`}
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    filterStore !== 'Semua'
                      ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/30'
                      : 'bg-emerald-50 text-emerald-600 group-hover:bg-emerald-100'
                  }`}
                >
                  <Store className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1 pr-5">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 leading-none">
                    Outlet / Toko
                  </span>
                  <select
                    value={filterStore}
                    onChange={(e) => setFilterStore(e.target.value)}
                    className="mt-1 w-full appearance-none bg-transparent text-[13px] font-bold text-slate-900 focus:outline-none cursor-pointer truncate"
                  >
                    <option value="Semua">Semua Toko ({storeOptions.length})</option>
                    {storeOptions.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <ChevronDown className="w-4 h-4 text-slate-400 group-hover:text-slate-600 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 transition-colors" />
              </label>

              {/* 4. Jenis Kunjungan */}
              <label
                className={`group relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer ${
                  filterJenis !== 'Semua'
                    ? 'bg-amber-50/60 border-amber-300 ring-1 ring-amber-200/70 shadow-sm'
                    : 'bg-white border-slate-200/90 hover:border-slate-300 shadow-[0_1px_2px_rgba(15,23,42,0.03)]'
                } focus-within:border-amber-400 focus-within:ring-2 focus-within:ring-amber-500/20`}
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    filterJenis !== 'Semua'
                      ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/30'
                      : 'bg-amber-50 text-amber-600 group-hover:bg-amber-100'
                  }`}
                >
                  <ClipboardList className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1 pr-5">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 leading-none">
                    Jenis Kunjungan
                  </span>
                  <select
                    value={filterJenis}
                    onChange={(e) => setFilterJenis(e.target.value)}
                    className="mt-1 w-full appearance-none bg-transparent text-[13px] font-bold text-slate-900 focus:outline-none cursor-pointer truncate"
                  >
                    <option value="Semua">Semua Jenis</option>
                    <option value="Rutin">Rutin</option>
                    <option value="Dadakan">Dadakan</option>
                    <option value="Tindak lanjut temuan sebelumnya">Tindak lanjut temuan sebelumnya</option>
                  </select>
                </div>
                <ChevronDown className="w-4 h-4 text-slate-400 group-hover:text-slate-600 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 transition-colors" />
              </label>
            </div>
          </div>
        );
      })()}

      {/* 6 Colorful Vibrant Power BI KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-3.5">
        {/* Card 1 */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white p-3.5 sm:p-4 shadow-md">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-blue-100">Rata-rata Skor</span>
            <Award className="w-4 h-4 sm:w-5 sm:h-5 text-blue-200 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold mt-2 tabular-nums">{metrics.avgScore.toFixed(2)}</p>
          <p className="text-[10px] sm:text-[11px] text-blue-100 mt-1 font-medium">
            {metrics.totalVisits === 0
              ? 'Target KPI ≥ 85'
              : metrics.avgScore >= 85
              ? '✓ Sesuai Target KPI'
              : metrics.avgScore >= 70
              ? '▲ Perlu Perbaikan'
              : '✕ Urgent (< 70)'}
          </p>
        </div>

        {/* Card 2 */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white p-3.5 sm:p-4 shadow-md">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-emerald-100">% Capai KPI ≥85</span>
            <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-100 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold mt-2 tabular-nums">{metrics.pctKPI.toFixed(2)}%</p>
          <p className="text-[10px] sm:text-[11px] text-emerald-100 mt-1 font-medium">
            {metrics.countBaik} Baik • {metrics.countPerlu} Perbaikan
          </p>
        </div>

        {/* Card 3 */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-600 text-white p-3.5 sm:p-4 shadow-md">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-sky-100">Total Kunjungan</span>
            <ClipboardCheck className="w-4 h-4 sm:w-5 sm:h-5 text-sky-100 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold mt-2 tabular-nums">{metrics.totalVisits}</p>
          <p className="text-[10px] sm:text-[11px] text-sky-100 mt-1 font-medium">
            {metrics.uniqueAuditedStores} dari {metrics.totalActiveStores} toko teraudit
          </p>
        </div>

        {/* Card 4 */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 text-white p-3.5 sm:p-4 shadow-md">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-rose-100">Audit Kurang &lt;70</span>
            <Flame className="w-4 h-4 sm:w-5 sm:h-5 text-rose-100 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold mt-2 tabular-nums">{metrics.countKurang}</p>
          <p className="text-[10px] sm:text-[11px] text-rose-100 mt-1 font-medium">
            {metrics.countKurang > 0 ? 'Re-audit maks. 1 minggu' : '✓ Nol toko di bawah 70'}
          </p>
        </div>

        {/* Card 5 */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white p-3.5 sm:p-4 shadow-md">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-amber-100">Temuan Open</span>
            <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5 text-amber-100 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold mt-2 tabular-nums">{metrics.temuanOpen}</p>
          <p className="text-[10px] sm:text-[11px] text-amber-100 mt-1 font-medium">
            {metrics.temuanOverdue} Overdue • {metrics.rusakBelum} Rusak Blm Lapor
          </p>
        </div>

        {/* Card 6 */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-violet-600 to-purple-700 text-white p-3.5 sm:p-4 shadow-md">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-violet-100">Nilai SPG / SPB</span>
            <Star className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 fill-amber-300 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold mt-2 tabular-nums">{metrics.avgSpg.toFixed(2)}</p>
          <p className="text-[10px] sm:text-[11px] text-violet-100 mt-1 font-medium">
            Skala 1–5 ({metrics.totalSpgEvaluated} evaluasi)
          </p>
        </div>
      </div>

      {/* CHART ROW 1: 3 Executive Visuals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Chart 1: Monthly Trend (5 cols) */}
        <div className="lg:col-span-5 rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80 border-t-4 border-t-blue-600">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Tren Rata-rata Skor Bulanan</h3>
              <p className="text-xs text-slate-500">Perbandingan capaian vs Garis Target KPI (85)</p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200">
              Target 85
            </span>
          </div>
          <div className="h-64">
            {metrics.monthlyTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metrics.monthlyTrend} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis domain={[50, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip
                    contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }}
                    formatter={(val: number, name: string) => [name === 'avg' ? `${Number(val).toFixed(2)} poin` : val, name === 'avg' ? 'Rata-rata Skor' : name]}
                  />
                  <ReferenceLine y={85} stroke="#10B981" strokeDasharray="5 5" strokeWidth={2} />
                  <Area
                    type="monotone"
                    dataKey="avg"
                    stroke="#2563EB"
                    strokeWidth={3}
                    fill="url(#scoreGrad)"
                    dot={{ r: 5, fill: '#2563EB', stroke: '#FFFFFF', strokeWidth: 2 }}
                    activeDot={{ r: 7 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Belum ada data kunjungan untuk grafik tren bulanan
              </div>
            )}
          </div>
        </div>

        {/* Chart 2: Skor per Bagian A-G (4 cols) */}
        <div className="lg:col-span-4 rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80 border-t-4 border-t-teal-500">
          <div className="mb-4">
            <h3 className="text-sm font-extrabold text-slate-900">Skor Kepatuhan per Bagian A–G</h3>
            <p className="text-xs text-slate-500">Rata-rata 7 pilar operasional (skala 0–100)</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.sectionChart} layout="vertical" margin={{ top: 0, right: 20, left: 6, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis type="category" dataKey="name" width={104} tick={{ fontSize: 10, fill: '#1E293B', fontWeight: 600 }} />
                <Tooltip
                  contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }}
                  formatter={(val: number) => [`${Number(val).toFixed(2)} / 100`, 'Skor Bagian']}
                />
                <ReferenceLine x={85} stroke="#10B981" strokeDasharray="4 4" />
                <Bar dataKey="avg" radius={[0, 8, 8, 0]} barSize={18}>
                  {metrics.sectionChart.map((entry) => (
                    <Cell key={entry.code} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 3: Donut Distribusi Kategori KPI (3 cols) */}
        <div className="lg:col-span-3 rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80 border-t-4 border-t-emerald-500 flex flex-col">
          <div className="mb-2">
            <h3 className="text-sm font-extrabold text-slate-900">Distribusi Kategori KPI</h3>
            <p className="text-xs text-slate-500">Proporsi status kunjungan toko</p>
          </div>
          <div className="relative h-52 flex-1">
            {metrics.totalVisits > 0 ? (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={metrics.kpiDonut}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={4}
                    >
                      {metrics.kpiDonut.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-extrabold text-slate-900">{metrics.pctKPI.toFixed(0)}%</span>
                  <span className="text-[10px] font-bold text-emerald-600 uppercase">Target KPI</span>
                </div>
              </>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">Belum ada data</div>
            )}
          </div>
          <div className="space-y-1.5 mt-2">
            {metrics.kpiDonut.map((d) => (
              <div key={d.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-slate-600 font-medium">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                  {d.name}
                </span>
                <span className="font-bold text-slate-900">{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CHART ROW 2: Area Benchmark + Pareto Top 8 Failing Items */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Chart 4: Area / SPV Comparison */}
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80 border-t-4 border-t-violet-600">
          <div className="mb-4">
            <h3 className="text-sm font-extrabold text-slate-900">Performa Skor per Area / SPV Toko</h3>
            <p className="text-xs text-slate-500">Benchmark rata-rata antar wilayah SPV vs Target KPI (85)</p>
          </div>
          <div className="h-64">
            {metrics.areaChart.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={metrics.areaChart} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="area" tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip
                    contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }}
                    formatter={(val: number, name: string) => [
                      name === 'avg' ? `${Number(val).toFixed(2)} poin` : `${val}`,
                      name === 'avg' ? 'Rata-rata Skor' : 'Target KPI',
                    ]}
                  />
                  <Bar dataKey="avg" radius={[10, 10, 0, 0]} barSize={38}>
                    {metrics.areaChart.map((entry) => (
                      <Cell key={entry.fullArea} fill={entry.color} />
                    ))}
                  </Bar>
                  <Line type="monotone" dataKey="target" stroke="#10B981" strokeWidth={2.5} strokeDasharray="5 5" dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Belum ada data perbandingan Area / SPV
              </div>
            )}
          </div>
        </div>

        {/* Chart 5: Top 8 Failing Checklist Items (Pareto) */}
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80 border-t-4 border-t-rose-500">
          <div className="mb-4">
            <h3 className="text-sm font-extrabold text-slate-900">Top 8 Poin Checklist Paling Sering &quot;Tidak&quot;</h3>
            <p className="text-xs text-slate-500">Analisis Pareto — temuan SOP yang paling sering terulang</p>
          </div>
          <div className="h-64">
            {metrics.paretoChart.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.paretoChart} layout="vertical" margin={{ top: 0, right: 24, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis type="category" dataKey="label" width={126} tick={{ fontSize: 10, fill: '#1E293B', fontWeight: 600 }} />
                  <Tooltip
                    contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }}
                    formatter={(val: number) => [`${val}x tidak sesuai`, 'Temuan']}
                  />
                  <Bar dataKey="tidak" fill="#F43F5E" radius={[0, 8, 8, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Belum ada poin &quot;Tidak&quot; — atau belum ada data audit
              </div>
            )}
          </div>
        </div>
      </div>

      {/* RANKING ROW 3: Top Best & Top Priority Stores */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Top 8 Best */}
        <div className="rounded-2xl bg-white shadow-sm border border-slate-200/80 overflow-hidden">
          <div className="px-5 py-3.5 bg-gradient-to-r from-emerald-50 to-teal-50 border-b border-emerald-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-emerald-600" />
              <h3 className="text-sm font-extrabold text-emerald-950">Top Toko Performa Terbaik</h3>
            </div>
            <span className="text-[11px] font-bold text-emerald-700">Klik baris untuk lihat laporan</span>
          </div>
          <div className="divide-y divide-slate-100">
            {metrics.topStores.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">Belum ada toko yang diaudit</p>
            ) : (
              metrics.topStores.map((st, idx) => {
                const tone = getScoreTone(st.avg);
                return (
                  <button
                    key={st.nama}
                    type="button"
                    onClick={() => onViewReport(st.latestAudit)}
                    className="w-full px-5 py-3 flex items-center justify-between hover:bg-emerald-50/40 transition text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${
                          idx === 0
                            ? 'bg-amber-400 text-slate-950 shadow-sm'
                            : idx === 1
                            ? 'bg-slate-300 text-slate-900'
                            : idx === 2
                            ? 'bg-orange-300 text-slate-950'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{st.nama}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {st.area || 'Tanpa Area'} • {st.visits}x audit • Terakhir {formatDateID(st.latestAudit.tanggal)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-extrabold border tabular-nums ${tone.pill}`}>
                        {st.avg.toFixed(2)}
                      </span>
                      <Eye className="w-4 h-4 text-slate-400" />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Top 8 Priority / Lowest */}
        <div className="rounded-2xl bg-white shadow-sm border border-slate-200/80 overflow-hidden">
          <div className="px-5 py-3.5 bg-gradient-to-r from-rose-50 to-amber-50 border-b border-rose-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertOctagon className="w-5 h-5 text-rose-600" />
              <h3 className="text-sm font-extrabold text-rose-950">Toko Prioritas Perbaikan (Skor Terendah)</h3>
            </div>
            <span className="text-[11px] font-bold text-rose-700">Wajib pantau Area Mgr</span>
          </div>
          <div className="divide-y divide-slate-100">
            {metrics.bottomStores.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">Belum ada toko yang diaudit</p>
            ) : (
              metrics.bottomStores.map((st, idx) => {
                const tone = getScoreTone(st.avg);
                return (
                  <button
                    key={st.nama}
                    type="button"
                    onClick={() => onViewReport(st.latestAudit)}
                    className="w-full px-5 py-3 flex items-center justify-between hover:bg-rose-50/40 transition text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 bg-rose-100 text-rose-700">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{st.nama}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {st.area || 'Tanpa Area'} • {st.visits}x audit • Terakhir {formatDateID(st.latestAudit.tanggal)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-extrabold border tabular-nums ${tone.pill}`}>
                        {st.avg.toFixed(2)}
                      </span>
                      <Eye className="w-4 h-4 text-slate-400" />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* OPERATIONAL SUMMARY ROW 4: Bagian H & Action Tracker */}
      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">Ringkasan Operasional Bagian H &amp; Tindak Lanjut</h3>
            <p className="text-xs text-slate-500">Monitoring kerusakan toko, komplain pelanggan, anak training &amp; SLA temuan</p>
          </div>
          <button
            type="button"
            onClick={onOpenHistory}
            className="text-xs font-bold text-amber-700 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 px-3 py-1.5 rounded-lg border border-amber-200 transition"
          >
            Buka Action Tracker →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-xl p-4 bg-amber-50/70 border border-amber-200">
            <div className="flex items-center gap-2 text-amber-800 text-xs font-bold mb-2">
              <AlertTriangle className="w-4 h-4" />
              Temuan Utama &amp; SLA
            </div>
            <div className="flex items-baseline gap-3">
              <span className="text-2xl font-extrabold text-slate-900">{metrics.temuanOpen}</span>
              <span className="text-xs font-semibold text-amber-700">Open / Progress</span>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              <span className={metrics.temuanOverdue > 0 ? 'font-bold text-rose-600' : ''}>
                {metrics.temuanOverdue} Overdue
              </span>{' '}
              • {metrics.temuanClosed} Closed
            </p>
          </div>

          <div className="rounded-xl p-4 bg-rose-50/70 border border-rose-200">
            <div className="flex items-center gap-2 text-rose-800 text-xs font-bold mb-2">
              <Wrench className="w-4 h-4" />
              H.1 Kerusakan Toko
            </div>
            <div className="flex items-baseline gap-3">
              <span className="text-2xl font-extrabold text-slate-900">{metrics.rusakBelum}</span>
              <span className="text-xs font-semibold text-rose-700">Belum Dilaporkan</span>
            </div>
            <p className="text-xs text-slate-600 mt-1">{metrics.rusakSudah} sudah dilaporkan ke SPV</p>
          </div>

          <div className="rounded-xl p-4 bg-orange-50/70 border border-orange-200">
            <div className="flex items-center gap-2 text-orange-800 text-xs font-bold mb-2">
              <MessageSquareWarning className="w-4 h-4" />
              H.2 Komplain Belum Ditangani
            </div>
            <div className="flex items-baseline gap-3">
              <span className="text-2xl font-extrabold text-slate-900">
                {metrics.kompProdukBelum + metrics.kompServiceBelum}
              </span>
              <span className="text-xs font-semibold text-orange-700">Menunggu SPV</span>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              {metrics.kompProdukBelum} Produk • {metrics.kompServiceBelum} Service
            </p>
          </div>

          <div className="rounded-xl p-4 bg-emerald-50/70 border border-emerald-200">
            <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold mb-2">
              <GraduationCap className="w-4 h-4" />
              H.3 Rekomendasi Training
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-emerald-700">{metrics.trainLanjut}</span>
              <span className="text-xs font-semibold text-emerald-800">Lanjut</span>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              {metrics.trainPerpanjang} Perpanjang • {metrics.trainTidak} Tidak lanjut
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
