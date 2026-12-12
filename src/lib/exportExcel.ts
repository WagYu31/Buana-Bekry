import * as XLSX from 'xlsx';
import { ALL_CHECKLIST_ITEMS } from '../data/checklist';
import { AuditRecord, StoreMaster } from '../types';
import { computeAuditScore, isOverdue } from './scoring';

export function exportToExcel(stores: StoreMaster[], audits: AuditRecord[]) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Rekap Kunjungan Audit
  const auditRows = audits.map((a) => {
    const s = computeAuditScore(a.answers, a.spgEvaluations);
    const base: Record<string, string | number> = {
      'ID Audit': a.auditCode,
      Tanggal: a.tanggal,
      Bulan: a.tanggal.slice(0, 7),
      'Nama Toko': a.namaToko,
      'Area / SPV': a.area,
      'Area Manager': a.areaManager,
      'Jam Datang': a.jamDatang,
      'Jam Pulang': a.jamPulang,
      'Audit SC': a.namaAuditSC,
      'Kepala Toko': a.kepalaToko,
      'SPG/SPB': a.namaSpgBertugas,
      'Jenis Kunjungan': a.jenisKunjungan,
      'Skor Total': s.score ?? '',
      Kategori: s.kategori,
      Tindakan: s.tindakan,
      Sesuai: s.sesuai,
      Tidak: s.tidak,
      'N/A': s.na,
      'Skor A (Pelayanan)': s.sections[0].score ?? '',
      'Skor B (Kebersihan)': s.sections[1].score ?? '',
      'Skor C (Display)': s.sections[2].score ?? '',
      'Skor D (SPG/SPB)': s.sections[3].score ?? '',
      'Skor E (Stok)': s.sections[4].score ?? '',
      'Skor F (Peralatan)': s.sections[5].score ?? '',
      'Skor G (Minuman)': s.sections[6].score ?? '',
      'Avg SPG (1-5)': s.avgSpg ?? '',
      'Jumlah Foto': a.photos.length + a.kerusakan.filter((k) => k.photo).length,
      'Catatan Stok Mkt SC': a.catatanStokMkt,
      'Link Drive': a.driveLink,
    };
    for (const item of ALL_CHECKLIST_ITEMS) {
      base[item.code] = a.answers[item.code] || '';
    }
    return base;
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(auditRows.length ? auditRows : [{ Info: 'Belum ada data audit' }]), 'Rekap_Audit');

  // Sheet 2: Temuan & Tindak Lanjut
  const temuanRows = audits.flatMap((a) =>
    a.temuanUtama.map((t) => ({
      'ID Audit': a.auditCode,
      Tanggal: a.tanggal,
      'Nama Toko': a.namaToko,
      'Area / SPV': a.area,
      'Kode Poin': t.kodePoin,
      Temuan: t.temuan,
      'Tindak Lanjut': t.tindakLanjut,
      PIC: t.pic,
      'Batas Waktu': t.batasWaktu,
      Status: t.status,
      SLA: t.status === 'Closed' ? 'Selesai' : isOverdue(t.batasWaktu, t.status) ? 'OVERDUE' : 'On Track',
    }))
  );
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(temuanRows.length ? temuanRows : [{ Info: 'Belum ada temuan' }]), 'Temuan_TindakLanjut');

  // Sheet 3: Bagian H — Kerusakan & Komplain
  const rusakRows = audits.flatMap((a) =>
    a.kerusakan.map((k) => ({
      'ID Audit': a.auditCode,
      Tanggal: a.tanggal,
      'Nama Toko': a.namaToko,
      'Area / SPV': a.area,
      'Barang Rusak': k.barang,
      'Sejak Kapan': k.sejakKapan,
      'Sudah Dilaporkan': k.sudahDilaporkan,
      'Status Perbaikan': k.statusPerbaikan,
      Catatan: k.catatan,
    }))
  );
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rusakRows.length ? rusakRows : [{ Info: 'Belum ada kerusakan' }]), 'Kerusakan_Toko');

  const kompRows = audits.flatMap((a) =>
    a.komplain.map((k) => ({
      'ID Audit': a.auditCode,
      Tanggal: a.tanggal,
      'Nama Toko': a.namaToko,
      'Area / SPV': a.area,
      'Isi Komplain': k.isi,
      Jenis: k.jenis,
      'Sudah Ditangani': k.sudahDitangani,
      Catatan: k.catatan,
    }))
  );
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(kompRows.length ? kompRows : [{ Info: 'Belum ada komplain' }]), 'Komplain_Pelanggan');

  // Sheet 4: Master Toko
  const storeRows = stores.map((st) => ({
    'Kode Toko': st.kode,
    'Nama Toko': st.nama,
    'Area / SPV': st.area,
    'Area Manager': st.areaManager,
    'Kepala Toko': st.kepalaToko,
    'Tipe Outlet': st.tipe,
    Status: st.status,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(storeRows.length ? storeRows : [{ Info: 'Belum ada master toko' }]), 'Master_Toko');

  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `BUANA_Audit_Kunjungan_Toko_${dateTag}.xlsx`);
}
