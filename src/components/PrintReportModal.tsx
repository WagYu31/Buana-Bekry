import React, { useState } from 'react';
import { Printer, X, ExternalLink, Edit3, Camera, Trash2 } from 'lucide-react';
import { AUDIT_SECTIONS } from '../data/checklist';
import { AuditRecord, PhotoItem } from '../types';
import { computeAuditScore, formatDateID, getScoreTone } from '../lib/scoring';
import { compressImageFile } from '../lib/imageCompress';

interface PrintReportModalProps {
  audit: AuditRecord | null;
  onClose: () => void;
  onEdit: (audit: AuditRecord) => void;
  onUpdateAudit: (audit: AuditRecord) => Promise<void>;
  onPreviewPhoto: (photo: PhotoItem) => void;
}

export const PrintReportModal: React.FC<PrintReportModalProps> = ({
  audit,
  onClose,
  onEdit,
  onUpdateAudit,
  onPreviewPhoto,
}) => {
  const [uploading, setUploading] = useState(false);

  if (!audit) return null;
  const summary = computeAuditScore(audit.answers, audit.spgEvaluations);
  const tone = getScoreTone(summary.score);

  const handleQuickAddPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const added: PhotoItem[] = [];
      for (const file of Array.from(files)) {
        const dataUrl = await compressImageFile(file);
        added.push({
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          dataUrl,
          caption: file.name.replace(/\.[^.]+$/, ''),
          tag: 'Temuan',
          createdAt: new Date().toISOString(),
        });
      }
      const updated: AuditRecord = {
        ...audit,
        photos: [...audit.photos, ...added],
        updatedAt: new Date().toISOString(),
      };
      await onUpdateAudit(updated);
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteGalleryPhoto = async (photoId: string) => {
    const updated: AuditRecord = {
      ...audit,
      photos: audit.photos.filter((p) => p.id !== photoId),
      updatedAt: new Date().toISOString(),
    };
    await onUpdateAudit(updated);
  };

  const allPhotos: (PhotoItem & { deletable?: boolean })[] = [
    ...audit.photos.map((p) => ({ ...p, deletable: true })),
    ...audit.kerusakan.filter((k) => k.photo).map((k) => ({ ...k.photo!, caption: `Kerusakan: ${k.barang}`, deletable: false })),
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm overflow-y-auto p-3 sm:p-6 print-only-container">
      <div className="max-w-4xl mx-auto bg-white rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden print-only-container">
        {/* Top Action Bar (hidden when printing!) */}
        <div className="no-print sticky top-0 z-10 px-3.5 sm:px-5 py-3 sm:py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2 border-b border-slate-700">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <img src="/buana-logo.jpg" alt="BUANA" className="w-8 h-8 rounded-full object-cover bg-black shrink-0" />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-extrabold truncate">
                Laporan Audit — {audit.namaToko} ({audit.auditCode})
              </p>
              <p className="hidden sm:block text-[11px] text-slate-300">Bisa langsung tambah foto, edit data, atau cetak PDF</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <label className="cursor-pointer inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] sm:text-xs font-extrabold transition">
              <Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              {uploading ? 'Upload…' : '+ Foto'}
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleQuickAddPhotos(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
            <button
              type="button"
              onClick={() => onEdit(audit)}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] sm:text-xs font-extrabold transition"
            >
              <Edit3 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] sm:text-xs font-extrabold transition"
            >
              <Printer className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup laporan"
              className="p-1.5 sm:p-2 rounded-xl bg-slate-800 hover:bg-rose-600 text-white transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable A4 Content */}
        <div className="p-4 sm:p-8 space-y-5 sm:space-y-6 text-slate-900">
          {/* Official Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-4 border-b-2 border-slate-900">
            <div className="flex items-center gap-3 sm:gap-4">
              <img src="/buana-logo.jpg" alt="BUANA Bakery & Coffee" className="w-12 h-12 sm:w-16 sm:h-16 rounded-full object-cover bg-black shrink-0" />
              <div>
                <h1 className="text-base sm:text-xl font-extrabold tracking-tight text-slate-900">Form Audit Kunjungan Toko — Audit SC</h1>
                <p className="text-[11px] sm:text-xs font-bold text-amber-700 uppercase tracking-wider">BUANA Bakery &amp; Coffee • {audit.auditCode}</p>
              </div>
            </div>
            <div className={`px-4 py-2 rounded-2xl border text-center self-start sm:self-auto ${tone.pill}`}>
              <span className="block text-[10px] font-bold uppercase">Skor Akhir</span>
              <span className="text-2xl font-extrabold tabular-nums">{summary.score !== null ? summary.score.toFixed(2) : '—'}</span>
              <span className="block text-[10px] font-bold">{summary.kategoriShort}</span>
            </div>
          </div>

          {/* Identitas Kunjungan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs bg-slate-50 p-3.5 sm:p-4 rounded-2xl border border-slate-200">
            <p><span className="text-slate-500">Nama Toko:</span> <strong className="text-slate-900">{audit.namaToko}</strong></p>
            <p><span className="text-slate-500">Area / SPV Toko:</span> <strong>{audit.area || '-'}</strong></p>
            <p><span className="text-slate-500">Tanggal Kunjungan:</span> <strong>{formatDateID(audit.tanggal)}</strong></p>
            <p><span className="text-slate-500">Jam Datang – Pulang:</span> <strong>{audit.jamDatang} – {audit.jamPulang}</strong></p>
            <p><span className="text-slate-500">Nama Audit SC:</span> <strong>{audit.namaAuditSC || '-'}</strong></p>
            <p><span className="text-slate-500">Kepala Toko:</span> <strong>{audit.kepalaToko || '-'}</strong></p>
            <p><span className="text-slate-500">SPG/SPB Bertugas:</span> <strong>{audit.namaSpgBertugas || '-'}</strong></p>
            <p><span className="text-slate-500">Jenis Kunjungan:</span> <strong>{audit.jenisKunjungan}</strong></p>
          </div>

          {/* Sections A-G Tables */}
          {AUDIT_SECTIONS.map((sec) => (
            <div key={sec.code} className="print-break-avoid">
              <h2 className="text-xs font-extrabold uppercase tracking-wider px-3 py-1.5 rounded-t-lg text-white" style={{ backgroundColor: sec.hex }}>
                {sec.title}
              </h2>
              <div className="overflow-x-auto">
              <table className="w-full min-w-[500px] text-[11px] border-collapse border border-slate-300">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-300 px-2 py-1 w-10 text-center">No</th>
                    <th className="border border-slate-300 px-2 py-1 text-left">Yang diperiksa</th>
                    <th className="border border-slate-300 px-2 py-1 w-14 text-center">Sesuai</th>
                    <th className="border border-slate-300 px-2 py-1 w-14 text-center">Tidak</th>
                    <th className="border border-slate-300 px-2 py-1 w-12 text-center">N/A</th>
                    <th className="border border-slate-300 px-2 py-1 w-44 text-left">Catatan</th>
                  </tr>
                </thead>
                <tbody>
                  {sec.items.map((item) => {
                    const ans = audit.answers[item.code] || '';
                    return (
                      <tr key={item.code} className={ans === 'Tidak' ? 'bg-rose-50/70' : ''}>
                        <td className="border border-slate-300 px-2 py-1 text-center font-bold">{item.code}</td>
                        <td className="border border-slate-300 px-2 py-1">{item.text}</td>
                        <td className="border border-slate-300 px-2 py-1 text-center font-extrabold text-emerald-700">{ans === 'Sesuai' ? '✓' : ''}</td>
                        <td className="border border-slate-300 px-2 py-1 text-center font-extrabold text-rose-600">{ans === 'Tidak' ? '✓' : ''}</td>
                        <td className="border border-slate-300 px-2 py-1 text-center font-semibold text-slate-500">{ans === 'N/A' ? 'N/A' : ''}</td>
                        <td className="border border-slate-300 px-2 py-1 text-slate-700">{audit.itemNotes[item.code] || ''}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
              {sec.code === 'E' && audit.catatanStokMkt && (
                <p className="text-[11px] mt-1 bg-sky-50 border border-sky-200 rounded px-2.5 py-1.5">
                  <strong>Catatan Stok Mkt SC:</strong> {audit.catatanStokMkt}
                </p>
              )}
            </div>
          ))}

          {/* Evaluasi SPG/SPB */}
          {audit.spgEvaluations.length > 0 && (
            <div className="print-break-avoid">
              <h2 className="text-xs font-extrabold uppercase px-3 py-1.5 rounded-t-lg bg-amber-600 text-white">
                Evaluasi Kerja SPG/SPB (Nilai 1–5)
              </h2>
              <div className="overflow-x-auto">
              <table className="w-full min-w-[500px] text-[11px] border-collapse border border-slate-300">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-300 px-2 py-1 text-left">Nama SPG/SPB</th>
                    <th className="border border-slate-300 px-2 py-1 text-center">Sikap</th>
                    <th className="border border-slate-300 px-2 py-1 text-center">Kerapian</th>
                    <th className="border border-slate-300 px-2 py-1 text-center">Kecepatan</th>
                    <th className="border border-slate-300 px-2 py-1 text-center">Pengetahuan</th>
                    <th className="border border-slate-300 px-2 py-1 text-left">Catatan</th>
                  </tr>
                </thead>
                <tbody>
                  {audit.spgEvaluations.map((ev) => (
                    <tr key={ev.id}>
                      <td className="border border-slate-300 px-2 py-1 font-bold">{ev.nama}</td>
                      <td className="border border-slate-300 px-2 py-1 text-center">{ev.sikap}</td>
                      <td className="border border-slate-300 px-2 py-1 text-center">{ev.kerapian}</td>
                      <td className="border border-slate-300 px-2 py-1 text-center">{ev.kecepatan}</td>
                      <td className="border border-slate-300 px-2 py-1 text-center">{ev.pengetahuan}</td>
                      <td className="border border-slate-300 px-2 py-1">{ev.catatan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          )}

          {/* Rekap Skor Bagian I */}
          <div className="print-break-avoid">
            <h2 className="text-xs font-extrabold uppercase px-3 py-1.5 rounded-t-lg bg-slate-900 text-white">
              I. Rekap Skor &amp; Tindakan Wajib
            </h2>
            <div className="overflow-x-auto">
            <table className="w-full min-w-[440px] text-[11px] border-collapse border border-slate-300">
              <thead className="bg-slate-100">
                <tr>
                  <th className="border border-slate-300 px-2 py-1 text-left">Bagian</th>
                  <th className="border border-slate-300 px-2 py-1 text-center">Poin</th>
                  <th className="border border-slate-300 px-2 py-1 text-center">Sesuai</th>
                  <th className="border border-slate-300 px-2 py-1 text-center">Tidak</th>
                  <th className="border border-slate-300 px-2 py-1 text-center">N/A</th>
                  <th className="border border-slate-300 px-2 py-1 text-center">Skor</th>
                </tr>
              </thead>
              <tbody>
                {summary.sections.map((s) => (
                  <tr key={s.code}>
                    <td className="border border-slate-300 px-2 py-1 font-semibold">{s.title}</td>
                    <td className="border border-slate-300 px-2 py-1 text-center">{s.totalPoints}</td>
                    <td className="border border-slate-300 px-2 py-1 text-center font-bold text-emerald-700">{s.sesuai}</td>
                    <td className="border border-slate-300 px-2 py-1 text-center font-bold text-rose-600">{s.tidak}</td>
                    <td className="border border-slate-300 px-2 py-1 text-center">{s.na}</td>
                    <td className="border border-slate-300 px-2 py-1 text-center font-bold tabular-nums">{s.score !== null ? s.score.toFixed(2) : 'N/A'}</td>
                  </tr>
                ))}
                <tr className="bg-blue-50 font-extrabold">
                  <td className="border border-slate-300 px-2 py-1.5">TOTAL</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">54</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">{summary.sesuai}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">{summary.tidak}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">{summary.na}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center text-blue-700 tabular-nums">
                    {summary.score !== null ? summary.score.toFixed(2) : '—'}
                  </td>
                </tr>
              </tbody>
            </table>
            </div>
            <p className="text-xs mt-2">
              <strong>Kategori:</strong> {summary.kategori} • <strong>Tindakan:</strong> {summary.tindakan}
            </p>
          </div>

          {/* Temuan Utama */}
          {audit.temuanUtama.length > 0 && (
            <div className="print-break-avoid">
              <h2 className="text-xs font-extrabold uppercase px-3 py-1.5 rounded-t-lg bg-indigo-700 text-white">
                Temuan Utama &amp; Tindak Lanjut
              </h2>
              <div className="overflow-x-auto">
              <table className="w-full min-w-[500px] text-[11px] border-collapse border border-slate-300">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-300 px-2 py-1 text-left">Temuan</th>
                    <th className="border border-slate-300 px-2 py-1 text-left">Tindak Lanjut</th>
                    <th className="border border-slate-300 px-2 py-1 text-center">PIC</th>
                    <th className="border border-slate-300 px-2 py-1 text-center">Batas Waktu</th>
                    <th className="border border-slate-300 px-2 py-1 text-center">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {audit.temuanUtama.map((t) => (
                    <tr key={t.id}>
                      <td className="border border-slate-300 px-2 py-1 font-semibold">{t.kodePoin ? `[${t.kodePoin}] ` : ''}{t.temuan}</td>
                      <td className="border border-slate-300 px-2 py-1">{t.tindakLanjut}</td>
                      <td className="border border-slate-300 px-2 py-1 text-center">{t.pic}</td>
                      <td className="border border-slate-300 px-2 py-1 text-center">{formatDateID(t.batasWaktu)}</td>
                      <td className="border border-slate-300 px-2 py-1 text-center font-bold">{t.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          )}

          {/* Galeri Lampiran Foto (selalu tampil saat di layar supaya mudah klik Tambah Foto!) */}
          <div className={`print-break-avoid ${allPhotos.length === 0 && !audit.driveLink ? 'no-print' : ''}`}>
            <div className="px-3 py-1.5 rounded-t-lg bg-amber-600 text-white flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase">
                Lampiran Foto Temuan ({allPhotos.length})
              </h2>
              <label className="no-print cursor-pointer inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-white/20 hover:bg-white/30 text-white text-[11px] font-bold transition">
                <Camera className="w-3 h-3" />
                {uploading ? 'Mengupload…' : '+ Tambah Foto'}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    handleQuickAddPhotos(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            <div className="p-3 border border-slate-300 rounded-b-lg space-y-3">
              {audit.driveLink && (
                <a
                  href={audit.driveLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Link Folder Google Drive: {audit.driveLink}
                </a>
              )}
              {allPhotos.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {allPhotos.map((ph) => (
                    <figure key={ph.id} className="relative border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                      <img
                        src={ph.dataUrl}
                        alt={ph.caption}
                        onClick={() => onPreviewPhoto(ph)}
                        className="w-full aspect-[4/3] object-cover cursor-pointer"
                      />
                      {ph.deletable && (
                        <button
                          type="button"
                          onClick={() => handleDeleteGalleryPhoto(ph.id)}
                          title="Hapus foto ini"
                          className="no-print absolute top-1.5 right-1.5 p-1 rounded-lg bg-rose-600/90 hover:bg-rose-700 text-white shadow"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                      <figcaption className="px-2 py-1.5 text-[10px] font-semibold text-slate-700">
                        {ph.tag ? `[${ph.tag}] ` : ''}
                        {ph.caption || 'Foto temuan'}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              ) : (
                <p className="no-print text-xs text-slate-500 text-center py-3">
                  Belum ada foto dilampirkan. Klik tombol <strong>+ Tambah Foto</strong> di atas untuk langsung upload foto dari galeri / kamera!
                </p>
              )}
            </div>
          </div>

          {/* 3-Column Signature Block */}
          <div className="print-break-avoid pt-2">
            <h2 className="text-xs font-extrabold uppercase mb-2">Tanda Tangan</h2>
            <div className="grid grid-cols-3 gap-4 text-xs text-center">
              {[
                { role: 'Audit SC', name: audit.namaAuditSC || '________________', date: formatDateID(audit.tanggal) },
                { role: 'Kepala Toko / SPG / SPB', name: audit.kepalaToko || '________________', date: formatDateID(audit.tanggal) },
                { role: 'Mengetahui, Area Manager', name: audit.areaManager || '________________', date: '________________' },
              ].map((sig) => (
                <div key={sig.role} className="border border-slate-300 rounded-xl p-3">
                  <p className="font-bold text-slate-700">{sig.role}</p>
                  <div className="h-16" />
                  <p className="font-extrabold text-slate-900 border-t border-slate-200 pt-1.5">{sig.name}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">Tgl: {sig.date}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Subtle Copyright Print Footer */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
            <span>© 2026 Wahyu • Sistem Audit Kunjungan Toko — BUANA Bakery &amp; Coffee</span>
            <span>Kontak / WhatsApp: 0857-7159-3522</span>
          </div>
        </div>
      </div>
    </div>
  );
};
