import { AUDIT_SECTIONS, SectionCode } from '../data/checklist';
import { AuditRecord, CheckStatus } from '../types';

export interface SectionScore {
  code: SectionCode;
  title: string;
  shortTitle: string;
  totalPoints: number;
  sesuai: number;
  tidak: number;
  na: number;
  filled: number;
  score: number | null; // null if all N/A or empty
}

export interface AuditScoreSummary {
  sesuai: number;
  tidak: number;
  na: number;
  filled: number;
  score: number | null;
  kategori: 'Baik (sesuai target KPI)' | 'Perlu perbaikan' | 'Kurang' | 'Belum dinilai';
  kategoriShort: 'Baik (KPI)' | 'Perlu Perbaikan' | 'Kurang (<70)' | 'Belum Dinilai';
  tindakan: string;
  sections: SectionScore[];
  avgSpg: number | null;
}

export function computeAuditScore(answers: Record<string, CheckStatus>, spgEvals?: AuditRecord['spgEvaluations']): AuditScoreSummary {
  let totalSesuai = 0;
  let totalTidak = 0;
  let totalNA = 0;

  const sections: SectionScore[] = AUDIT_SECTIONS.map((sec) => {
    let sesuai = 0;
    let tidak = 0;
    let na = 0;
    for (const item of sec.items) {
      const val = answers[item.code];
      if (val === 'Sesuai') sesuai++;
      else if (val === 'Tidak') tidak++;
      else if (val === 'N/A') na++;
    }
    totalSesuai += sesuai;
    totalTidak += tidak;
    totalNA += na;
    const denom = sec.count - na;
    const score = sesuai + tidak > 0 && denom > 0 ? Math.round((sesuai / denom) * 10000) / 100 : null;
    return {
      code: sec.code,
      title: sec.title,
      shortTitle: sec.shortTitle,
      totalPoints: sec.count,
      sesuai,
      tidak,
      na,
      filled: sesuai + tidak + na,
      score,
    };
  });

  const denom = 54 - totalNA;
  // Exact official formula: jumlah Sesuai ÷ (54 – jumlah N/A) × 100 (real value, 2 decimal places)
  const score = totalSesuai + totalTidak > 0 && denom > 0 ? Math.round((totalSesuai / denom) * 10000) / 100 : null;

  let kategori: AuditScoreSummary['kategori'] = 'Belum dinilai';
  let kategoriShort: AuditScoreSummary['kategoriShort'] = 'Belum Dinilai';
  let tindakan = '-';

  if (score !== null) {
    if (score >= 85) {
      kategori = 'Baik (sesuai target KPI)';
      kategoriShort = 'Baik (KPI)';
      tindakan = 'Kunjungan rutin';
    } else if (score >= 70) {
      kategori = 'Perlu perbaikan';
      kategoriShort = 'Perlu Perbaikan';
      tindakan = 'Temuan diperbaiki, dicek di kunjungan berikutnya';
    } else {
      kategori = 'Kurang';
      kategoriShort = 'Kurang (<70)';
      tindakan = 'Dilaporkan ke Area Manager hari itu, kunjungan ulang maks. 1 minggu';
    }
  }

  let avgSpg: number | null = null;
  if (spgEvals && spgEvals.length > 0) {
    const valid = spgEvals.filter((e) => e.nama.trim() !== '');
    if (valid.length > 0) {
      const sum = valid.reduce((acc, e) => acc + (e.sikap + e.kerapian + e.kecepatan + e.pengetahuan) / 4, 0);
      avgSpg = Math.round((sum / valid.length) * 100) / 100;
    }
  }

  return {
    sesuai: totalSesuai,
    tidak: totalTidak,
    na: totalNA,
    filled: totalSesuai + totalTidak + totalNA,
    score,
    kategori,
    kategoriShort,
    tindakan,
    sections,
    avgSpg,
  };
}

export function getScoreTone(score: number | null) {
  if (score === null) {
    return {
      pill: 'bg-slate-100 text-slate-600 border-slate-200',
      text: 'text-slate-500',
      bar: 'bg-slate-400',
      hex: '#94A3B8',
    };
  }
  if (score >= 85) {
    return {
      pill: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      text: 'text-emerald-600',
      bar: 'bg-emerald-500',
      hex: '#10B981',
    };
  }
  if (score >= 70) {
    return {
      pill: 'bg-amber-100 text-amber-800 border-amber-200',
      text: 'text-amber-600',
      bar: 'bg-amber-500',
      hex: '#F59E0B',
    };
  }
  return {
    pill: 'bg-rose-100 text-rose-800 border-rose-200',
    text: 'text-rose-600',
    bar: 'bg-rose-500',
    hex: '#EF4444',
  };
}

export function isOverdue(batasWaktu: string, status: string): boolean {
  if (!batasWaktu || status === 'Closed') return false;
  const today = new Date().toISOString().slice(0, 10);
  return batasWaktu < today;
}

export function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-');
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const idx = Number(m) - 1;
  return idx >= 0 && idx < 12 ? `${names[idx]} ${y}` : ym;
}

export function formatDateID(iso: string): string {
  if (!iso) return '-';
  const [y, m, d] = iso.split('-');
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const idx = Number(m) - 1;
  if (!y || !m || !d || idx < 0 || idx > 11) return iso;
  return `${Number(d)} ${names[idx]} ${y}`;
}
