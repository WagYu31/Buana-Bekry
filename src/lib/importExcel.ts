import * as XLSX from 'xlsx';
import { ALL_CHECKLIST_ITEMS } from '../data/checklist';
import {
  ActionStatus,
  AuditRecord,
  CheckStatus,
  KerusakanItem,
  KomplainItem,
  PrevFindingStatus,
  SpgEvaluation,
  StoreMaster,
  TemuanUtamaItem,
  TrainingItem,
  VisitType,
} from '../types';

export interface ImportExcelResult {
  audits: AuditRecord[];
  stores: StoreMaster[];
  formatDetected: 'vertical-sheets' | 'tabular-database' | 'none';
  skippedBlankSheets: number;
  warnings: string[];
}

const SKIP_SHEET_NAMES = new Set([
  'dashboard',
  'rekap_semua_toko',
  'rekap_per_toko',
  'cara_pakai',
  'panduan',
  'data_engine',
  'cetak_form',
  'form_cetak_audit',
  'master_toko',
  'isi1_daftar_toko',
]);

const CHECK_CODE_SET = new Set(ALL_CHECKLIST_ITEMS.map((i) => i.code));

const uid = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

function str(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

export function normalizeAreaName(area: string): string {
  const trimmed = area.trim().replace(/\s+/g, ' ');
  if (trimmed.toLowerCase() === 'taufik syahbani') return 'Taufiq Syahbani';
  return trimmed;
}

function parseExcelDate(val: unknown): string {
  if (val === null || val === undefined || val === '') return new Date().toISOString().slice(0, 10);
  if (typeof val === 'number' && val > 20000 && val < 90000) {
    // Excel serial date -> YYYY-MM-DD (UTC safe)
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }
  const s = str(val);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  // dd/mm/yyyy or dd-mm-yyyy
  const dmy = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/);
  if (dmy) {
    const d = dmy[1].padStart(2, '0');
    const m = dmy[2].padStart(2, '0');
    const y = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    return `${y}-${m}-${d}`;
  }
  const dt = new Date(s);
  if (!Number.isNaN(dt.getTime())) return dt.toISOString().slice(0, 10);
  return new Date().toISOString().slice(0, 10);
}

function normalizeCheck(val: unknown): CheckStatus {
  const s = str(val).toLowerCase();
  if (s === 'sesuai' || s === 'ya' || s === 'ok') return 'Sesuai';
  if (s === 'tidak' || s === 'no' || s === 'tdk') return 'Tidak';
  if (s === 'n/a' || s === 'na') return 'N/A';
  return '';
}

function normalizeVisitType(val: unknown): VisitType {
  const s = str(val).toLowerCase();
  if (s.includes('dadakan')) return 'Dadakan';
  if (s.includes('tindak')) return 'Tindak lanjut temuan sebelumnya';
  return 'Rutin';
}

function normalizePrevStatus(val: unknown): PrevFindingStatus {
  const s = str(val).toLowerCase();
  if (s.includes('sudah')) return 'Sudah diperbaiki semua';
  if (s.includes('belum')) return 'Belum';
  return 'N/A (Kunjungan Pertama)';
}

function normalizeActionStatus(val: unknown): ActionStatus {
  const s = str(val).toLowerCase();
  if (s.includes('close') || s.includes('selesai')) return 'Closed';
  if (s.includes('prog')) return 'In Progress';
  return 'Open';
}

function clamp1to5(val: unknown, fallback = 3): number {
  const n = Number(val);
  if (Number.isNaN(n) || n < 1) return fallback;
  return Math.min(5, Math.max(1, Math.round(n)));
}

function firstNonEmpty(row: unknown[], startCol: number, endCol = 8): string {
  for (let c = startCol; c <= Math.min(endCol, row.length - 1); c++) {
    const v = str(row[c]);
    if (v) return v;
  }
  return '';
}

function firstRawNonEmpty(row: unknown[], startCol: number, endCol = 8): unknown {
  for (let c = startCol; c <= Math.min(endCol, row.length - 1); c++) {
    if (row[c] !== null && row[c] !== undefined && str(row[c]) !== '') return row[c];
  }
  return '';
}

/**
 * Parse a single Vertical Audit Form sheet (supports BOTH our Audit_Kunjungan_Toko_Dashboard.xlsx
 * Toko_01..Toko_40 / renamed tabs AND the WhatsApp Form_Audit_Kunjungan_Toko_Audit_SC.xlsx layout!)
 */
function parseVerticalSheet(sheetName: string, sheet: XLSX.WorkSheet, seq: number): AuditRecord | null {
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '', raw: true });
  if (rows.length < 20) return null;

  // Verify this sheet actually contains audit checklist codes (e.g. A1, B1, C1)
  let foundCodes = 0;
  for (const r of rows) {
    if (CHECK_CODE_SET.has(str(r[0]).toUpperCase())) foundCodes++;
  }
  if (foundCodes < 10) return null;

  let namaToko = '';
  let area = '';
  let tanggalRaw: unknown = '';
  let jamDatang = '09:00';
  let jamPulang = '11:30';
  let namaAuditSC = '';
  let kepalaToko = '';
  let namaSpgBertugas = '';
  let jenisKunjungan: VisitType = 'Rutin';
  let temuanPrevStatus: PrevFindingStatus = 'N/A (Kunjungan Pertama)';
  let temuanPrevDetail = '';
  let catatanStokMkt = '';
  let driveLink = '';
  let areaManager = '';

  const answers: Record<string, CheckStatus> = {};
  const itemNotes: Record<string, string> = {};
  const spgEvaluations: SpgEvaluation[] = [];
  const kerusakan: KerusakanItem[] = [];
  const komplain: KomplainItem[] = [];
  const anakTraining: TrainingItem[] = [];
  const temuanUtama: TemuanUtamaItem[] = [];

  // Track active table column indices dynamically so both 5-col, 6-col, and 7-col layouts work!
  let colPilih = -1;
  let colSesuai = 3;
  let colTidak = 4;
  let colCatatan = 5;

  let mode: 'none' | 'spg' | 'kerusakan' | 'komplain' | 'training' | 'temuan' | 'sign' = 'none';
  let spgShift = 0; // 0 for our layout (A=nama, C=sikap, D=kerapian, E=kecepatan, F=pengetahuan, G=catatan), 1 for WA layout (A=nama, B=sikap...)

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] || [];
    const c0 = str(row[0]);
    const c0Low = c0.toLowerCase();

    // 1. Detect Identitas & single-row labeled fields
    if (c0Low === 'nama toko') {
      namaToko = firstNonEmpty(row, 2, 6);
      continue;
    }
    if (c0Low.startsWith('area / spv') || c0Low.startsWith('area/spv')) {
      area = firstNonEmpty(row, 2, 6);
      continue;
    }
    if (c0Low.startsWith('tanggal kunjungan')) {
      tanggalRaw = firstRawNonEmpty(row, 2, 6);
      continue;
    }
    if (c0Low.startsWith('jam datang')) {
      const jam = firstNonEmpty(row, 2, 6);
      if (jam) {
        const parts = jam.split(/[-–—]/).map((x) => x.trim());
        const fmtT = (t: string) => {
          const m = t.match(/(\d{1,2})[:.](\d{2})/);
          return m ? `${m[1].padStart(2, '0')}:${m[2]}` : t;
        };
        if (parts[0]) jamDatang = fmtT(parts[0]);
        if (parts[1]) jamPulang = fmtT(parts[1]);
      }
      continue;
    }
    if (c0Low === 'nama audit sc') {
      namaAuditSC = firstNonEmpty(row, 2, 6);
      continue;
    }
    if (c0Low.startsWith('kepala toko yang bertugas')) {
      kepalaToko = firstNonEmpty(row, 2, 6);
      continue;
    }
    if (c0Low.startsWith('nama spg/spb yang bertugas')) {
      namaSpgBertugas = firstNonEmpty(row, 2, 6);
      continue;
    }
    if (c0Low.startsWith('jenis kunjungan')) {
      const val = firstNonEmpty(row, 2, 6);
      if (val && !val.startsWith('☐')) jenisKunjungan = normalizeVisitType(val);
      continue;
    }
    if (c0Low.startsWith('catatan stok untuk mkt sc')) {
      const sameRow = firstNonEmpty(row, 2, 6);
      const nextRow = rows[i + 1] ? firstNonEmpty(rows[i + 1], 0, 6) : '';
      catatanStokMkt = sameRow || (nextRow && !/^[a-i]\.\s/i.test(nextRow) ? nextRow : '');
      mode = 'none';
      continue;
    }
    if (c0Low.startsWith('temuan kunjungan sebelumnya')) {
      const st = firstNonEmpty(row, 2, 3);
      if (st) temuanPrevStatus = normalizePrevStatus(st);
      temuanPrevDetail = firstNonEmpty(row, 4, 6);
      mode = 'none';
      continue;
    }
    if (c0Low.startsWith('link folder foto')) {
      driveLink = firstNonEmpty(row, 2, 6);
      mode = 'none';
      continue;
    }

    // 2. Detect table headers to adapt column offsets cleanly
    if (c0Low === 'no' && str(row[1]).toLowerCase().includes('yang diperiksa')) {
      mode = 'none';
      colPilih = -1;
      colSesuai = -1;
      colTidak = -1;
      colCatatan = -1;
      row.forEach((cell, idx) => {
        const h = str(cell).toLowerCase();
        if (h.includes('pilih') || h.includes('penilaian')) colPilih = idx;
        else if (h === 'sesuai') colSesuai = idx;
        else if (h === 'tidak') colTidak = idx;
        else if (h.includes('catatan')) colCatatan = idx;
      });
      continue;
    }

    if (c0Low === 'nama spg/spb' && row.some((x) => str(x).toLowerCase().includes('sikap'))) {
      mode = 'spg';
      spgShift = str(row[1]).toLowerCase().includes('sikap') ? 1 : 0;
      continue;
    }
    if (c0Low.startsWith('barang / bagian yang rusak')) {
      mode = 'kerusakan';
      continue;
    }
    if (c0Low === 'isi komplain') {
      mode = 'komplain';
      continue;
    }
    if (c0Low === 'nama' && row.some((x) => str(x).toLowerCase().includes('mulai training'))) {
      mode = 'training';
      continue;
    }
    if (c0Low === 'no' && str(row[1]).toLowerCase() === 'temuan') {
      mode = 'temuan';
      continue;
    }
    if (c0Low === 'tanda tangan') {
      mode = 'sign';
      continue;
    }

    // Stop sub-table modes when hitting section dividers
    if (/^[a-i]\.\s/i.test(c0) || c0Low.startsWith('kerusakan toko') || c0Low.startsWith('komplain pelanggan') || c0Low.startsWith('anak training') || c0Low.startsWith('lampiran foto')) {
      mode = 'none';
      continue;
    }

    // 3. Parse Checklist Items (A1..G12)
    const upperCode = c0.toUpperCase();
    if (CHECK_CODE_SET.has(upperCode)) {
      let status: CheckStatus = '';
      if (colPilih >= 0) {
        status = normalizeCheck(row[colPilih]);
      }
      if (!status) {
        const sVal = colSesuai >= 0 ? str(row[colSesuai]).toLowerCase() : '';
        const tVal = colTidak >= 0 ? str(row[colTidak]).toLowerCase() : '';
        if (sVal === 'n/a' || sVal === 'na' || tVal === 'n/a' || tVal === 'na') status = 'N/A';
        else if (sVal === '✓' || sVal === 'v' || sVal === 'x' || sVal === 'ya' || sVal === 'sesuai' || sVal === '1') status = 'Sesuai';
        else if (tVal === '✓' || tVal === 'v' || tVal === 'x' || tVal === 'tidak' || tVal === '1') status = 'Tidak';
      }
      if (status) answers[upperCode] = status;
      const note = colCatatan >= 0 ? str(row[colCatatan]) : '';
      if (note) itemNotes[upperCode] = note;
      continue;
    }

    // 4. Parse Sub-Tables
    if (mode === 'spg' && c0) {
      const sikapIdx = spgShift === 1 ? 1 : 2;
      spgEvaluations.push({
        id: uid('spg'),
        nama: c0,
        sikap: clamp1to5(row[sikapIdx], 4),
        kerapian: clamp1to5(row[sikapIdx + 1], 4),
        kecepatan: clamp1to5(row[sikapIdx + 2], 4),
        pengetahuan: clamp1to5(row[sikapIdx + 3], 4),
        catatan: str(row[sikapIdx + 4]),
      });
    } else if (mode === 'kerusakan' && c0) {
      const lap = str(row[3]).toLowerCase();
      kerusakan.push({
        id: uid('rsk'),
        barang: c0,
        sejakKapan: str(row[2]),
        sudahDilaporkan: lap === 'ya' ? 'Ya' : 'Belum',
        statusPerbaikan: lap === 'ya' ? 'In Progress' : 'Open',
        catatan: firstNonEmpty(row, 4, 6),
        photo: null,
      });
    } else if (mode === 'komplain' && c0) {
      const jns = str(row[2]).toLowerCase();
      const tng = str(row[3]).toLowerCase();
      komplain.push({
        id: uid('kmp'),
        isi: c0,
        jenis: jns.includes('serv') ? 'Service' : 'Produk',
        sudahDitangani: tng === 'ya' ? 'Ya' : 'Belum',
        catatan: firstNonEmpty(row, 4, 6),
      });
    } else if (mode === 'training' && c0) {
      const rek = str(row[3]).toLowerCase() || str(row[4]).toLowerCase();
      anakTraining.push({
        id: uid('trn'),
        nama: c0,
        mulaiTraining: row[2] ? parseExcelDate(row[2]) : '',
        rekomendasi: rek.includes('tidak') ? 'Tidak lanjut' : rek.includes('perpanjang') ? 'Perpanjang' : 'Lanjut',
        penilaian: firstNonEmpty(row, 5, 6) || str(row[3]),
      });
    } else if (mode === 'temuan' && str(row[1])) {
      temuanUtama.push({
        id: uid('tmn'),
        kodePoin: '',
        temuan: str(row[1]),
        tindakLanjut: str(row[2]),
        pic: str(row[4]) || str(row[3]),
        batasWaktu: row[5] ? parseExcelDate(row[5]) : '',
        status: normalizeActionStatus(row[6]),
      });
    } else if (mode === 'sign') {
      const amCell = str(row[5]);
      if (amCell && !amCell.toLowerCase().startsWith('mengetahui') && !amCell.toLowerCase().startsWith('tanggal')) {
        areaManager = amCell.replace(/^nama:\s*/i, '').trim();
      }
    }
  }

  // Skip completely blank form tabs!
  const filledAnswers = Object.values(answers).filter(Boolean).length;
  if (!namaToko && filledAnswers === 0) return null;

  // If tab was renamed (not Toko_01..Toko_40) and C5 left blank, fallback to sheet name
  const finalNamaToko = namaToko || sheetName;
  const now = new Date().toISOString();

  return {
    id: uid('imp'),
    auditCode: `AUD-${String(seq).padStart(3, '0')}`,
    storeId: '',
    namaToko: finalNamaToko,
    area: normalizeAreaName(area) || 'Area Umum',
    areaManager,
    tanggal: parseExcelDate(tanggalRaw),
    jamDatang,
    jamPulang,
    namaAuditSC,
    kepalaToko,
    namaSpgBertugas,
    jenisKunjungan,
    temuanSebelumnyaStatus: temuanPrevStatus,
    temuanSebelumnyaDetail: temuanPrevDetail,
    answers,
    itemNotes,
    catatanStokMkt,
    spgEvaluations,
    kerusakan,
    komplain,
    anakTraining,
    temuanUtama,
    photos: [],
    driveLink,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Parse Horizontal Database sheets (Rekap_Audit, Input_Audit_Toko, or Isi2_Audit_Toko)
 */
function parseTabularWorkbook(wb: XLSX.WorkBook, mainSheetName: string, nextSeq: number): { audits: AuditRecord[]; stores: StoreMaster[] } {
  const ws = wb.Sheets[mainSheetName];
  const rawRows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '', raw: true });

  // Find header row containing A1 or Nama Toko
  let hdrIdx = 0;
  for (let i = 0; i < Math.min(10, rawRows.length); i++) {
    const joined = rawRows[i].map((c) => str(c).toLowerCase()).join('|');
    if (joined.includes('nama toko') && (joined.includes('a1') || joined.includes('id audit'))) {
      hdrIdx = i;
      break;
    }
  }

  const headers = rawRows[hdrIdx].map((h) => str(h));
  const findCol = (pred: (h: string) => boolean) => headers.findIndex((h) => pred(h.toLowerCase()));

  const colId = findCol((h) => h.includes('id audit'));
  const colTgl = findCol((h) => h.includes('tanggal'));
  const colToko = findCol((h) => h.includes('nama toko'));
  const colArea = findCol((h) => h.includes('area / spv') || h.includes('area/spv'));
  const colAM = findCol((h) => h.includes('area manager'));
  const colDatang = findCol((h) => h.includes('jam') && h.includes('datang'));
  const colPulang = findCol((h) => h.includes('jam') && h.includes('pulang'));
  const colAuditor = findCol((h) => h.includes('audit sc'));
  const colKepala = findCol((h) => h.includes('kepala toko'));
  const colSpg = findCol((h) => h.includes('spg/spb'));
  const colJenis = findCol((h) => h.includes('jenis'));
  const colPrev = findCol((h) => h.includes('temuan') && h.includes('sebelumnya') && !h.includes('detail'));
  const colStok = findCol((h) => h.includes('mkt sc'));
  const colDrive = findCol((h) => h.includes('foto') || h.includes('drive'));

  const codeColMap: Record<string, number> = {};
  headers.forEach((h, idx) => {
    const m = h.trim().match(/^([A-G]\d{1,2})\b/i);
    if (m && CHECK_CODE_SET.has(m[1].toUpperCase())) {
      codeColMap[m[1].toUpperCase()] = idx;
    }
  });

  const audits: AuditRecord[] = [];
  let seq = nextSeq;
  const now = new Date().toISOString();

  for (let r = hdrIdx + 1; r < rawRows.length; r++) {
    const row = rawRows[r];
    const namaToko = colToko >= 0 ? str(row[colToko]) : '';
    const auditCodeRaw = colId >= 0 ? str(row[colId]) : '';
    const answers: Record<string, CheckStatus> = {};
    for (const [code, ci] of Object.entries(codeColMap)) {
      const val = normalizeCheck(row[ci]);
      if (val) answers[code] = val;
    }
    if (!namaToko && Object.keys(answers).length === 0) continue;

    audits.push({
      id: uid('imp'),
      auditCode: auditCodeRaw || `AUD-${String(seq).padStart(3, '0')}`,
      storeId: '',
      namaToko: namaToko || `Toko ${seq}`,
      area: normalizeAreaName(colArea >= 0 ? str(row[colArea]) : '') || 'Area Umum',
      areaManager: colAM >= 0 ? str(row[colAM]) : '',
      tanggal: colTgl >= 0 ? parseExcelDate(row[colTgl]) : now.slice(0, 10),
      jamDatang: (colDatang >= 0 ? str(row[colDatang]) : '') || '09:00',
      jamPulang: (colPulang >= 0 ? str(row[colPulang]) : '') || '11:30',
      namaAuditSC: colAuditor >= 0 ? str(row[colAuditor]) : '',
      kepalaToko: colKepala >= 0 ? str(row[colKepala]) : '',
      namaSpgBertugas: colSpg >= 0 ? str(row[colSpg]) : '',
      jenisKunjungan: colJenis >= 0 ? normalizeVisitType(row[colJenis]) : 'Rutin',
      temuanSebelumnyaStatus: colPrev >= 0 ? normalizePrevStatus(row[colPrev]) : 'N/A (Kunjungan Pertama)',
      temuanSebelumnyaDetail: '',
      answers,
      itemNotes: {},
      catatanStokMkt: colStok >= 0 ? str(row[colStok]) : '',
      spgEvaluations: [],
      kerusakan: [],
      komplain: [],
      anakTraining: [],
      temuanUtama: [],
      photos: [],
      driveLink: colDrive >= 0 ? str(row[colDrive]) : '',
      createdAt: now,
      updatedAt: now,
    });
    seq++;
  }

  return { audits, stores: [] };
}

/**
 * Main Entrypoint: Import ANY of our Excel Audit files (.xlsx / .xls) into Web App data!
 */
export async function importAuditExcelFile(file: File, existingAuditCount: number): Promise<ImportExcelResult> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const warnings: string[] = [];

  // 1. Check if workbook is horizontal database format first
  const tabularTab = wb.SheetNames.find((n) =>
    ['rekap_audit', 'input_audit_toko', 'isi2_audit_toko'].includes(n.toLowerCase())
  );

  let audits: AuditRecord[] = [];
  let skippedBlankSheets = 0;
  let formatDetected: ImportExcelResult['formatDetected'] = 'none';

  if (tabularTab) {
    formatDetected = 'tabular-database';
    const res = parseTabularWorkbook(wb, tabularTab, existingAuditCount + 1);
    audits = res.audits;
  } else {
    // 2. Scan all vertical store form sheets (Toko_01..Toko_40, renamed store tabs, or WhatsApp NAMA TOKO!)
    let seq = existingAuditCount + 1;
    let sawVerticalTemplate = false;
    for (const sname of wb.SheetNames) {
      if (SKIP_SHEET_NAMES.has(sname.toLowerCase())) continue;
      const ws = wb.Sheets[sname];
      const parsed = parseVerticalSheet(sname, ws, seq);
      if (parsed) {
        sawVerticalTemplate = true;
        audits.push(parsed);
        seq++;
      } else {
        skippedBlankSheets++;
      }
    }
    if (sawVerticalTemplate || audits.length > 0) {
      formatDetected = 'vertical-sheets';
    }
  }

  // Build unique Master Store entries from imported audits
  const storeMap = new Map<string, StoreMaster>();
  audits.forEach((a, idx) => {
    const key = a.namaToko.toLowerCase();
    if (!storeMap.has(key)) {
      const id = uid('st');
      storeMap.set(key, {
        id,
        kode: `BN-${String(idx + 1).padStart(3, '0')}`,
        nama: a.namaToko,
        area: a.area || 'Area Umum',
        areaManager: a.areaManager,
        kepalaToko: a.kepalaToko,
        tipe: Object.entries(a.answers).filter(([k, v]) => k.startsWith('G') && v === 'N/A').length >= 10
          ? 'Express (Roti Only)'
          : 'Full Store (Roti + Kopi)',
        status: 'Aktif',
      });
    }
    a.storeId = storeMap.get(key)!.id;
  });

  if (audits.length === 0) {
    warnings.push('Tidak ditemukan tab/baris toko yang sudah terisi di file Excel ini. Pastikan minimal Nama Toko atau poin ceklis A1–G12 sudah diisi.');
  }

  return {
    audits,
    stores: Array.from(storeMap.values()),
    formatDetected,
    skippedBlankSheets,
    warnings,
  };
}
