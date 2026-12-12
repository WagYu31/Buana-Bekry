import React, { useEffect, useRef } from 'react';
import { X, Download } from 'lucide-react';
import { PhotoItem } from '../types';

interface PhotoLightboxProps {
  photo: PhotoItem | null;
  onClose: () => void;
}

export const PhotoLightbox: React.FC<PhotoLightboxProps> = ({ photo, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (photo && !dlg.open) {
      dlg.showModal();
    } else if (!photo && dlg.open) {
      dlg.close();
    }
  }, [photo]);

  if (!photo) return null;

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="max-w-4xl w-[94vw] rounded-2xl bg-slate-950 p-0 text-white shadow-2xl border border-slate-700 overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          {photo.tag && (
            <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30 shrink-0">
              {photo.tag}
            </span>
          )}
          <p className="text-sm font-semibold truncate">{photo.caption || 'Foto Temuan Audit'}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={photo.dataUrl}
            download={`foto-audit-${photo.tag || 'temuan'}.jpg`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau foto"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-200 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
      <div className="p-4 flex items-center justify-center bg-black/80 max-h-[78vh]">
        <img
          src={photo.dataUrl}
          alt={photo.caption || 'Foto temuan'}
          className="max-h-[72vh] max-w-full object-contain rounded-lg"
        />
      </div>
    </dialog>
  );
};
