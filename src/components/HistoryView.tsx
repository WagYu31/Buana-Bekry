import React, { useMemo, useState } from 'react';
import {
  History,
  Search,
  Eye,
  Edit3,
  Trash2,
  Camera,
  AlertTriangle,
  Wrench,
  MessageSquareWarning,
  CheckCircle2,
} from 'lucide-react';
import { ActionStatus, AuditRecord, PhotoItem } from '../types';
import { computeAuditScore, formatDateID, getScoreTone, isOverdue } from '../lib/scoring';

interface HistoryViewProps {
  audits: AuditRecord[];
  onViewReport: (audit: AuditRecord) => void;
  onEditAudit: (audit: AuditRecord) => void;
  onDeleteAudit: (id: string) => Promise<void>;
  onUpdateAudit: (audit: AuditRecord) => Promise<void>;
  onPreviewPhoto: (photo: PhotoItem) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  audits,
  onViewReport,
  onEditAudit,
  onDeleteAudit,
  onUpdateAudit,
  onPreviewPhoto,
}) => {
  const [subTab, setSubTab] = useState<'visits' | 'actions'>('visits');
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const sortedAudits = useMemo(
    () =>
      [...audits]
        .filter((a) => {
          if (!search) return true;
          return `${a.auditCode} ${a.namaToko} ${a.area} ${a.namaAuditSC} ${a.tanggal}`
            .toLowerCase()
            .includes(search.toLowerCase());
        })
        .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.updatedAt.localeCompare(a.updatedAt)),
    [audits, search]
  );

  // Flattened Action Tracker items
  const allTemuan = useMemo(
    () =>
      audits.flatMap((a) =>
        a.temuanUtama.map((t) => ({
          audit: a,
          item: t,
          overdue: isOverdue(t.batasWaktu, t.status),
        }))
      ),
    [audits]
  );

  const allKerusakan = useMemo(
    () => audits.flatMap((a) => a.kerusakan.map((k) => ({ audit: a, item: k }))),
    [audits]
  );

  const allKomplain = useMemo(
    () => audits.flatMap((a) => a.komplain.map((k) => ({ audit: a, item: k }))),
    [audits]
  );

  const cycleTemuanStatus = async (audit: AuditRecord, temuanId: string, nextStatus: ActionStatus) => {
    const updated: AuditRecord = {
      ...audit,
      temuanUtama: audit.temuanUtama.map((t) => (t.id === temuanId ? { ...t, status: nextStatus } : t)),
      updatedAt: new Date().toISOString(),
    };
    await onUpdateAudit(updated);
  };

  const toggleKerusakanLapor = async (audit: AuditRecord, itemId: string) => {
    const updated: AuditRecord = {
      ...audit,
      kerusakan: audit.kerusakan.map((k) =>
        k.id === itemId ? { ...k, sudahDilaporkan: k.sudahDilaporkan === 'Ya' ? 'Belum' : 'Ya' } : k
      ),
      updatedAt: new Date().toISOString(),
    };
    await onUpdateAudit(updated);
  };

  const toggleKomplainTangani = async (audit: AuditRecord, itemId: string) => {
    const updated: AuditRecord = {
      ...audit,
      komplain: audit.komplain.map((k) =>
        k.id === itemId ? { ...k, sudahDitangani: k.sudahDitangani === 'Ya' ? 'Belum' : 'Ya' } : k
      ),
      updatedAt: new Date().toISOString(),
    };
    await onUpdateAudit(updated);
  };

  return (
    <div className="space-y-5 pb-20 lg:pb-8">
      {/* Header */}
      <div className="rounded-3xl bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 text-white p-6 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center">
            <History className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight">Arsip Laporan Audit &amp; Tindak Lanjut</h1>
            <p className="text-xs text-purple-100 mt-0.5">
              Dokumentasi hasil kunjungan, cetakan laporan resmi PDF, serta pemantauan penyelesaian temuan lapangan
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl bg-black/20 p-1 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSubTab('visits')}
            className={`px-4 py-2 rounded-lg text-xs font-extrabold transition ${
              subTab === 'visits' ? 'bg-white text-purple-700 shadow' : 'text-white/85 hover:text-white'
            }`}
          >
            Riwayat Audit ({audits.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('actions')}
            className={`px-4 py-2 rounded-lg text-xs font-extrabold transition ${
              subTab === 'actions' ? 'bg-white text-purple-700 shadow' : 'text-white/85 hover:text-white'
            }`}
          >
            Temuan &amp; Bagian H ({allTemuan.length + allKerusakan.length + allKomplain.length})
          </button>
        </div>
      </div>

      {subTab === 'visits' ? (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari toko, area, auditor, atau tanggal…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          {sortedAudits.length === 0 ? (
            <div className="rounded-2xl bg-white p-10 text-center border border-slate-200 text-sm text-slate-400">
              Belum ada riwayat kunjungan audit tersimpan.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sortedAudits.map((a) => {
                const s = computeAuditScore(a.answers, a.spgEvaluations);
                const tone = getScoreTone(s.score);
                const totalPhotos = a.photos.length + a.kerusakan.filter((k) => k.photo).length;
                return (
                  <div
                    key={a.id}
                    className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            <span className="px-2 py-0.5 rounded-md bg-slate-900 text-amber-300 text-[10px] font-extrabold">
                              {a.auditCode}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold">
                              {a.jenisKunjungan}
                            </span>
                            {totalPhotos > 0 && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold">
                                <Camera className="w-3 h-3" /> {totalPhotos} foto
                              </span>
                            )}
                          </div>
                          <h3 className="text-base font-extrabold text-slate-900 truncate">{a.namaToko}</h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {a.area || 'Tanpa Area'} • {formatDateID(a.tanggal)} • Auditor: {a.namaAuditSC || '-'}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <span className={`inline-block px-3 py-1 rounded-full text-sm font-extrabold border tabular-nums ${tone.pill}`}>
                            {s.score !== null ? s.score.toFixed(2) : '—'}
                          </span>
                          <p className="text-[10px] font-bold text-slate-500 mt-1">{s.kategoriShort}</p>
                        </div>
                      </div>

                      {/* Mini Section Score Pills */}
                      <div className="mt-3.5 grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                        {s.sections.map((sec) => (
                          <div key={sec.code} className="rounded-lg bg-slate-50 border border-slate-100 py-1 text-center">
                            <span className="block text-[9px] font-bold text-slate-400">{sec.code}</span>
                            <span className="text-[10px] font-extrabold text-slate-800 tabular-nums">
                              {sec.score !== null ? sec.score.toFixed(2) : '—'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onViewReport(a)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Laporan / Print PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditAudit(a)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                      </div>

                      {confirmDeleteId === a.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteAudit(a.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold"
                          >
                            Yakin Hapus?
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-bold"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(a.id)}
                          className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 transition"
                          title="Hapus kunjungan"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Action Tracker for Temuan, Kerusakan & Komplain */
        <div className="space-y-5">
          {/* Temuan Utama */}
          <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 bg-amber-50 border-b border-amber-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <h3 className="text-sm font-extrabold text-amber-950">Temuan Utama &amp; Tindak Lanjut ({allTemuan.length})</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {allTemuan.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-400">Belum ada catatan temuan utama.</p>
              ) : (
                allTemuan.map(({ audit, item, overdue }) => (
                  <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-extrabold text-slate-900">{audit.namaToko}</span>
                        {item.kodePoin && (
                          <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                            {item.kodePoin}
                          </span>
                        )}
                        {overdue && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">
                            OVERDUE
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-slate-800">{item.temuan}</p>
                      <p className="text-xs text-slate-500">
                        Tindak lanjut: {item.tindakLanjut || '-'} • PIC: <strong>{item.pic || '-'}</strong> • Batas: {formatDateID(item.batasWaktu)}
                      </p>
                    </div>
                    <select
                      value={item.status}
                      onChange={(e) => cycleTemuanStatus(audit, item.id, e.target.value as ActionStatus)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-extrabold border shrink-0 ${
                        item.status === 'Closed'
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                          : item.status === 'In Progress'
                          ? 'bg-amber-100 text-amber-800 border-amber-200'
                          : 'bg-rose-100 text-rose-800 border-rose-200'
                      }`}
                    >
                      <option value="Open">Open</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Closed">Closed ✓</option>
                    </select>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Kerusakan Toko */}
          <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 bg-rose-50 border-b border-rose-200 flex items-center gap-2">
              <Wrench className="w-4 h-4 text-rose-600" />
              <h3 className="text-sm font-extrabold text-rose-950">Bagian H.1 — Kerusakan Toko ({allKerusakan.length})</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {allKerusakan.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-400">Belum ada laporan kerusakan.</p>
              ) : (
                allKerusakan.map(({ audit, item }) => (
                  <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {item.photo && (
                        <img
                          src={item.photo.dataUrl}
                          alt={item.barang}
                          onClick={() => onPreviewPhoto(item.photo!)}
                          className="w-12 h-12 rounded-xl object-cover border border-rose-200 cursor-pointer shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-500">
                          {audit.namaToko} • {formatDateID(audit.tanggal)} • Sejak: {item.sejakKapan || '-'}
                        </p>
                        <p className="text-sm font-bold text-slate-900">{item.barang}</p>
                        {item.catatan && <p className="text-xs text-slate-500">{item.catatan}</p>}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleKerusakanLapor(audit, item.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border shrink-0 transition ${
                        item.sudahDilaporkan === 'Ya'
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                          : 'bg-rose-100 text-rose-800 border-rose-200 hover:bg-rose-200'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {item.sudahDilaporkan === 'Ya' ? 'Sudah Dilaporkan' : 'Belum Dilaporkan (Klik ubah)'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Komplain Pelanggan */}
          <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 bg-orange-50 border-b border-orange-200 flex items-center gap-2">
              <MessageSquareWarning className="w-4 h-4 text-orange-600" />
              <h3 className="text-sm font-extrabold text-orange-950">Bagian H.2 — Komplain Pelanggan ({allKomplain.length})</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {allKomplain.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-400">Belum ada komplain pelanggan.</p>
              ) : (
                allKomplain.map(({ audit, item }) => (
                  <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-600">{audit.namaToko}</span>
                        <span className="px-2 py-0.5 rounded bg-orange-100 text-orange-800 text-[10px] font-bold">{item.jenis}</span>
                      </div>
                      <p className="text-sm font-bold text-slate-900 mt-0.5">{item.isi}</p>
                      {item.catatan && <p className="text-xs text-slate-500">{item.catatan}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleKomplainTangani(audit, item.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border shrink-0 transition ${
                        item.sudahDitangani === 'Ya'
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                          : 'bg-orange-100 text-orange-800 border-orange-200 hover:bg-orange-200'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {item.sudahDitangani === 'Ya' ? 'Sudah Ditangani' : 'Belum Ditangani (Klik ubah)'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
