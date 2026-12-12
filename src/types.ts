export type CheckStatus = 'Sesuai' | 'Tidak' | 'N/A' | '';

export type VisitType = 'Rutin' | 'Dadakan' | 'Tindak lanjut temuan sebelumnya';

export type PrevFindingStatus = 'Sudah diperbaiki semua' | 'Belum' | 'N/A (Kunjungan Pertama)';

export type ActionStatus = 'Open' | 'In Progress' | 'Closed';

export type StoreType = 'Full Store (Roti + Kopi)' | 'Express (Roti Only)';

export interface StoreMaster {
  id: string;
  kode: string;
  nama: string;
  area: string;
  areaManager: string;
  kepalaToko: string;
  tipe: StoreType;
  status: 'Aktif' | 'Non-Aktif';
}

export interface PhotoItem {
  id: string;
  dataUrl: string; // Compressed WebP/JPEG data URL (~100-200 KB)
  caption: string;
  tag?: string; // e.g. "B8", "Kerusakan", "Umum"
  createdAt: string;
}

export interface SpgEvaluation {
  id: string;
  nama: string;
  sikap: number; // 1-5
  kerapian: number; // 1-5
  kecepatan: number; // 1-5
  pengetahuan: number; // 1-5
  catatan: string;
}

export interface KerusakanItem {
  id: string;
  barang: string;
  sejakKapan: string;
  sudahDilaporkan: 'Ya' | 'Belum';
  statusPerbaikan: ActionStatus;
  catatan: string;
  photo?: PhotoItem | null;
}

export interface KomplainItem {
  id: string;
  isi: string;
  jenis: 'Produk' | 'Service';
  sudahDitangani: 'Ya' | 'Belum';
  catatan: string;
}

export interface TrainingItem {
  id: string;
  nama: string;
  mulaiTraining: string;
  penilaian: string;
  rekomendasi: 'Lanjut' | 'Perpanjang' | 'Tidak lanjut';
}

export interface TemuanUtamaItem {
  id: string;
  kodePoin: string;
  temuan: string;
  tindakLanjut: string;
  pic: string;
  batasWaktu: string;
  status: ActionStatus;
}

export interface AuditRecord {
  id: string;
  auditCode: string; // e.g. AUD-001
  storeId: string;
  namaToko: string;
  area: string;
  areaManager: string;
  tanggal: string; // YYYY-MM-DD
  jamDatang: string;
  jamPulang: string;
  namaAuditSC: string;
  kepalaToko: string;
  namaSpgBertugas: string;
  jenisKunjungan: VisitType;
  temuanSebelumnyaStatus: PrevFindingStatus;
  temuanSebelumnyaDetail: string;

  // 54 checklist answers & per-item notes
  answers: Record<string, CheckStatus>;
  itemNotes: Record<string, string>;

  // Section E special note
  catatanStokMkt: string;

  // Section D SPG evaluations
  spgEvaluations: SpgEvaluation[];

  // Section H
  kerusakan: KerusakanItem[];
  komplain: KomplainItem[];
  anakTraining: TrainingItem[];

  // Temuan utama & tindak lanjut
  temuanUtama: TemuanUtamaItem[];

  // Photos & optional Drive folder link
  photos: PhotoItem[];
  driveLink: string;

  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export type NavTab = 'dashboard' | 'audit-form' | 'stores' | 'history' | 'settings';
