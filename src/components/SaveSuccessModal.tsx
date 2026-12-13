import React, { useEffect, useRef } from 'react';
import { BarChart3, Printer, Plus, Cloud, HardDrive, Camera, CheckCircle2 } from 'lucide-react';
import { AuditRecord } from '../types';
import { computeAuditScore, formatDateID, getScoreTone } from '../lib/scoring';
import { isCloudConfigured } from '../lib/storage';

interface SaveSuccessModalProps {
  audit: AuditRecord | null;
  isUpdate: boolean;
  onGoDashboard: () => void;
  onViewReport: (audit: AuditRecord) => void;
  onNewAudit: () => void;
}

export const SaveSuccessModal: React.FC<SaveSuccessModalProps> = ({
  audit,
  isUpdate,
  onGoDashboard,
  onViewReport,
  onNewAudit,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (audit && !dlg.open) {
      dlg.showModal();
    } else if (!audit && dlg.open) {
      dlg.close();
    }
  }, [audit]);

  if (!audit) return null;

  const summary = computeAuditScore(audit.answers, audit.spgEvaluations);
  const tone = getScoreTone(summary.score);
  const totalPhotos = audit.photos.length + audit.kerusakan.filter((k) => k.photo).length;

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onGoDashboard();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onGoDashboard();
      }}
      className="no-print p-0 bg-transparent border-0 max-w-[420px] w-[92vw] overflow-visible focus:outline-none"
    >
      <div className="animate-apple-sheet relative rounded-[30px] bg-white/95 backdrop-blur-2xl shadow-[0_30px_90px_rgba(15,23,42,0.24)] ring-1 ring-black/[0.06] overflow-hidden">
        {/* Subtle luminous top wash */}
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-emerald-50/90 via-emerald-50/25 to-transparent pointer-events-none" />

        <div className="relative px-7 pt-8 pb-7 text-center">
          {/* Apple Pay Style Animated Checkmark Emblem */}
          <div className="relative w-20 h-20 mx-auto mb-5 flex items-center justify-center">
            <div className="animate-apple-halo absolute inset-0 rounded-full bg-emerald-400 blur-md" />
            <div className="relative w-20 h-20 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-600 shadow-lg shadow-emerald-500/35 flex items-center justify-center">
              <svg viewBox="0 0 56 56" className="w-14 h-14" fill="none" aria-hidden="true">
                <circle
                  cx="28"
                  cy="28"
                  r="24"
                  stroke="rgba(255,255,255,0.45)"
                  strokeWidth="2.5"
                  className="animate-apple-circle"
                />
                <path
                  d="M17 28.8L24.2 36L39.5 20.5"
                  stroke="#FFFFFF"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="animate-apple-check"
                />
              </svg>
            </div>
          </div>

          {/* Subtle Brand + Sync Status Pill */}
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100/90 border border-slate-200/80 text-[11px] font-semibold text-slate-600 mb-2.5">
            {isCloudConfigured ? (
              <>
                <Cloud className="w-3.5 h-3.5 text-emerald-600" />
                <span>Tersinkron ke Cloud • {audit.auditCode}</span>
              </>
            ) : (
              <>
                <HardDrive className="w-3.5 h-3.5 text-amber-600" />
                <span>Tersimpan • {audit.auditCode}</span>
              </>
            )}
          </div>

          {/* Crisp Apple Typography */}
          <h2 className="text-[22px] font-extrabold tracking-[-0.025em] text-slate-900 leading-tight">
            {isUpdate ? 'Perubahan Disimpan' : 'Audit Berhasil Disimpan'}
          </h2>
          <p className="text-[13px] font-medium text-slate-500 mt-1.5 leading-relaxed">
            <span className="font-bold text-slate-800">{audit.namaToko}</span>
            <span className="mx-1.5 text-slate-300">•</span>
            <span>{formatDateID(audit.tanggal)}</span>
            {audit.area && (
              <>
                <span className="mx-1.5 text-slate-300">•</span>
                <span>{audit.area}</span>
              </>
            )}
          </p>

          {/* Apple Wallet Style Frosted Summary Tray */}
          <div className="mt-5 rounded-2xl bg-slate-100/75 border border-slate-200/70 p-3.5 grid grid-cols-3 divide-x divide-slate-200/80">
            <div className="px-2">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Skor Akhir
              </span>
              <span className={`block text-xl font-black tracking-tight tabular-nums mt-0.5 ${tone.text}`}>
                {summary.score !== null ? summary.score.toFixed(2) : '—'}
              </span>
              <span className="block text-[10px] font-bold text-slate-600 truncate">
                {summary.kategoriShort}
              </span>
            </div>

            <div className="px-2">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Ceklis SOP
              </span>
              <span className="flex items-center justify-center gap-1 text-xl font-black tracking-tight tabular-nums text-slate-900 mt-0.5">
                {summary.filled}
                <span className="text-xs font-bold text-slate-400">/54</span>
              </span>
              <span className="block text-[10px] font-semibold text-slate-500">
                {summary.sesuai}✓ • {summary.tidak}✕
              </span>
            </div>

            <div className="px-2">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Lampiran
              </span>
              <span className="flex items-center justify-center gap-1 text-xl font-black tracking-tight tabular-nums text-slate-900 mt-0.5">
                <Camera className="w-4 h-4 text-amber-500" />
                {totalPhotos}
              </span>
              <span className="block text-[10px] font-semibold text-slate-500">
                {totalPhotos > 0 ? 'Foto tersimpan' : 'Belum ada foto'}
              </span>
            </div>
          </div>

          {/* Subtle Auto-Sync Cloud Reassurance */}
          <div className="mt-3.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-semibold text-emerald-800">
            {isCloudConfigured ? (
              <Cloud className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            )}
            <span>
              {isCloudConfigured
                ? 'Tersimpan otomatis ke Cloud — langsung tampil di perangkat Bos'
                : 'Dashboard BI & Rekap Multi-Toko telah diperbarui otomatis'}
            </span>
          </div>

          {/* Apple-Style Action Buttons */}
          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              onClick={onGoDashboard}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-2xl bg-slate-900 hover:bg-slate-800 active:scale-[0.985] text-white text-sm font-bold tracking-[-0.01em] shadow-lg shadow-slate-900/15 transition-all"
            >
              <BarChart3 className="w-4 h-4 text-amber-400" />
              Selesai &amp; Lihat Dashboard BI
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onViewReport(audit)}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200/80 active:scale-[0.985] text-slate-800 text-xs font-bold transition-all"
              >
                <Printer className="w-3.5 h-3.5 text-slate-600" />
                Laporan / PDF
              </button>
              <button
                type="button"
                onClick={onNewAudit}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 active:scale-[0.985] text-emerald-800 border border-emerald-200/70 text-xs font-bold transition-all"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-600" />
                Isi Audit Lagi
              </button>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
};
