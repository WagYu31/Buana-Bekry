import React, { useState } from 'react';
import { Lock, Eye, EyeOff, ArrowRight, ShieldCheck, AlertCircle } from 'lucide-react';

const PORTAL_AUTH_KEY = 'buana_portal_auth_v1';
const PORTAL_TOKEN = '430bdbf725176837'; // tied to current password hash prefix
const PORTAL_PW_SHA256 = '430bdbf7251768377bcd9dc3c9ffdb34c7fec081962691b8f705dd5b5197000d';
const PORTAL_PW_FNV = '84cffc8';

export function isPortalAuthenticated(): boolean {
  try {
    return (
      localStorage.getItem(PORTAL_AUTH_KEY) === PORTAL_TOKEN ||
      sessionStorage.getItem(PORTAL_AUTH_KEY) === PORTAL_TOKEN
    );
  } catch {
    return false;
  }
}

export function clearPortalAuthentication(): void {
  try {
    localStorage.removeItem(PORTAL_AUTH_KEY);
    sessionStorage.removeItem(PORTAL_AUTH_KEY);
  } catch {
    // ignore storage errors
  }
}

async function verifyPortalPassword(input: string): Promise<boolean> {
  const salted = `buana-portal-login:${input}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salted));
    const hex = Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return hex === PORTAL_PW_SHA256;
  }
  let h = 2166136261;
  for (let i = 0; i < salted.length; i++) {
    h ^= salted.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16) === PORTAL_PW_FNV;
}

interface LoginGateProps {
  onSuccess: () => void;
}

export const LoginGate: React.FC<LoginGateProps> = ({ onSuccess }) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError('Silakan masukkan kata sandi terlebih dahulu.');
      return;
    }
    setChecking(true);
    setError(null);
    try {
      const ok = await verifyPortalPassword(password);
      if (ok) {
        try {
          if (remember) {
            localStorage.setItem(PORTAL_AUTH_KEY, PORTAL_TOKEN);
            sessionStorage.removeItem(PORTAL_AUTH_KEY);
          } else {
            sessionStorage.setItem(PORTAL_AUTH_KEY, PORTAL_TOKEN);
            localStorage.removeItem(PORTAL_AUTH_KEY);
          }
        } catch {
          // ignore storage errors
        }
        onSuccess();
      } else {
        setError('Kata sandi salah. Periksa huruf besar/kecil lalu coba lagi.');
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen w-full relative overflow-hidden bg-[#120D0A] flex flex-col items-center justify-center px-4 py-10">
      {/* Subtle warm ambient espresso/gold glow */}
      <div className="pointer-events-none absolute -top-32 -left-24 w-96 h-96 rounded-full bg-amber-500/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-36 -right-24 w-[28rem] h-[28rem] rounded-full bg-orange-600/15 blur-3xl" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[36rem] h-[36rem] rounded-full bg-amber-300/[0.04] blur-3xl" />

      {/* Centered Login Card */}
      <div className="animate-apple-sheet relative w-full max-w-[400px] rounded-[28px] bg-white/[0.97] backdrop-blur-2xl shadow-[0_24px_70px_rgba(0,0,0,0.55)] border border-white/20 overflow-hidden">
        {/* Thin signature BUANA gradient accent */}
        <div className="h-1.5 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500" />

        <div className="p-7 sm:p-8">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center">
            <div className="relative">
              <img
                src="/buana-logo.jpg"
                alt="BUANA Bakery & Coffee"
                className="w-20 h-20 rounded-full object-cover bg-black ring-[3px] ring-amber-400/90 shadow-lg"
              />
              <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-slate-900 text-amber-400 ring-2 ring-white flex items-center justify-center shadow">
                <Lock className="w-3.5 h-3.5" />
              </span>
            </div>

            <span className="mt-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200/80 text-amber-800 text-[10px] font-extrabold uppercase tracking-[0.14em]">
              <ShieldCheck className="w-3 h-3 text-amber-600" />
              Portal Audit SC • Internal
            </span>
            <h1 className="mt-2.5 text-xl font-black tracking-tight text-slate-900">
              BUANA Bakery &amp; Coffee
            </h1>
            <p className="mt-1 text-xs font-medium text-slate-500">
              Masukkan kata sandi untuk mengakses dashboard &amp; form audit
            </p>
          </div>

          {/* Password-Only Form */}
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <label className="block">
              <span className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 mb-1.5">
                Kata Sandi
              </span>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoFocus
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi…"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  className={`w-full rounded-2xl bg-slate-50 border pl-10 pr-11 py-3.5 text-sm font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 transition ${
                    error
                      ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-500/20'
                      : 'border-slate-200 focus:border-amber-400 focus:ring-amber-500/25'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            {error && (
              <div className="flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2.5 text-xs font-bold text-rose-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                <span>{error}</span>
              </div>
            )}

            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-amber-500 focus:ring-amber-400 accent-amber-500"
              />
              <span className="text-xs font-semibold text-slate-600">Tetap masuk di perangkat ini</span>
            </label>

            <button
              type="submit"
              disabled={checking || !password}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 hover:from-amber-300 hover:to-orange-400 disabled:opacity-50 text-slate-950 text-sm font-extrabold shadow-lg shadow-amber-500/25 active:scale-[0.98] transition-all"
            >
              <span>{checking ? 'Memeriksa…' : 'Masuk ke Portal'}</span>
              {!checking && <ArrowRight className="w-4 h-4 stroke-[2.5]" />}
            </button>
          </form>
        </div>
      </div>

      {/* Subtle Copyright Footer */}
      <p className="relative mt-6 text-[11px] font-medium text-stone-400 text-center">
        © 2026 <strong className="text-stone-300">Wahyu</strong> • BUANA Bakery &amp; Coffee Audit SC
      </p>
    </div>
  );
};
