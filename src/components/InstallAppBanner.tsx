import React, { useEffect, useState } from 'react';
import { Download, Share, X, Smartphone } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'buana_pwa_install_dismissed_v1';

export const InstallAppBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    if (standalone) {
      setIsInstalled(true);
      return;
    }

    const ua = window.navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/i.test(ua) && !(window as Window & { MSStream?: unknown }).MSStream;
    const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
    if (isIos && isSafari) {
      setShowIosGuide(true);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowIosGuide(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
    }
    setDeferredPrompt(null);
  };

  if (isInstalled || dismissed || (!deferredPrompt && !showIosGuide)) {
    return null;
  }

  return (
    <div className="no-print mb-4 rounded-2xl bg-gradient-to-r from-[#1A130F] via-[#261B15] to-[#1A130F] text-white px-4 py-3 shadow-md border border-amber-400/25 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <img
          src="/icons/icon-192.png"
          alt="BUANA Audit"
          className="w-10 h-10 rounded-xl ring-1 ring-amber-400/50 shrink-0 shadow"
        />
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-extrabold text-white flex items-center gap-1.5">
            <Smartphone className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">Pasang Aplikasi BUANA Audit di HP</span>
          </p>
          {deferredPrompt ? (
            <p className="text-[11px] text-stone-300 leading-snug mt-0.5">
              Buka full-screen langsung dari layar utama HP seperti aplikasi resmi.
            </p>
          ) : (
            <p className="text-[11px] text-stone-300 leading-snug mt-0.5 flex flex-wrap items-center gap-1">
              <span>Di Safari iPhone: ketuk ikon</span>
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/15 text-amber-300 font-bold">
                <Share className="w-3 h-3" /> Bagikan
              </span>
              <span>lalu pilih <strong className="text-white">Tambah ke Layar Utama</strong>.</span>
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {deferredPrompt && (
          <button
            type="button"
            onClick={handleInstallClick}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-xs font-extrabold shadow transition"
          >
            <Download className="w-3.5 h-3.5" />
            Install
          </button>
        )}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Tutup banner install"
          className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-white/10 transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
