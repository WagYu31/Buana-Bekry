import React from 'react';
import {
  BarChart3,
  ClipboardPlus,
  Store,
  History,
  Settings,
  Cloud,
  HardDrive,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { NavTab } from '../types';
import { isCloudConfigured } from '../lib/storage';

interface SidebarProps {
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
  storeCount: number;
  auditCount: number;
  openIssuesCount: number;
  syncing?: boolean;
  onSync?: () => void;
}

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  activePill: string;
  activeIconBg: string;
  idleIconColor: string;
  mobileActive: string;
}[] = [
  {
    id: 'dashboard',
    label: 'Dashboard BI',
    shortLabel: 'Dashboard',
    icon: BarChart3,
    activePill: 'bg-white text-slate-900 shadow-sm ring-1 ring-amber-300/80',
    activeIconBg: 'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm shadow-amber-500/30',
    idleIconColor: 'text-amber-600 bg-amber-50',
    mobileActive: 'text-amber-600 bg-amber-50',
  },
  {
    id: 'audit-form',
    label: 'Isi Audit',
    shortLabel: 'Isi Audit',
    icon: ClipboardPlus,
    activePill: 'bg-white text-slate-900 shadow-sm ring-1 ring-emerald-300/80',
    activeIconBg: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm shadow-emerald-500/30',
    idleIconColor: 'text-emerald-600 bg-emerald-50',
    mobileActive: 'text-emerald-600 bg-emerald-50',
  },
  {
    id: 'stores',
    label: 'Toko & Rekap',
    shortLabel: 'Toko',
    icon: Store,
    activePill: 'bg-white text-slate-900 shadow-sm ring-1 ring-sky-300/80',
    activeIconBg: 'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sm shadow-sky-500/30',
    idleIconColor: 'text-sky-600 bg-sky-50',
    mobileActive: 'text-sky-600 bg-sky-50',
  },
  {
    id: 'history',
    label: 'Riwayat & Temuan',
    shortLabel: 'Riwayat',
    icon: History,
    activePill: 'bg-white text-slate-900 shadow-sm ring-1 ring-violet-300/80',
    activeIconBg: 'bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-sm shadow-violet-500/30',
    idleIconColor: 'text-violet-600 bg-violet-50',
    mobileActive: 'text-violet-600 bg-violet-50',
  },
  {
    id: 'settings',
    label: 'Export & Backup',
    shortLabel: 'Export',
    icon: Settings,
    activePill: 'bg-white text-slate-900 shadow-sm ring-1 ring-rose-300/80',
    activeIconBg: 'bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-sm shadow-rose-500/30',
    idleIconColor: 'text-rose-600 bg-rose-50',
    mobileActive: 'text-rose-600 bg-rose-50',
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelect,
  storeCount,
  auditCount,
  openIssuesCount,
  syncing = false,
  onSync,
}) => {
  return (
    <>
      {/* Sleek Colorful Glassmorphic Top Navbar (Desktop + Mobile Brand Bar) */}
      <header className="no-print sticky top-0 z-30 bg-white/90 backdrop-blur-xl border-b border-slate-200/80 shadow-[0_4px_24px_rgba(15,23,42,0.05)]">
        {/* Thin vibrant brand gradient hairline on top */}
        <div className="h-1 w-full bg-gradient-to-r from-amber-400 via-orange-500 via-rose-500 via-violet-500 to-sky-500" />

        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-[70px] flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: BUANA Brand Badge (pops crisply on white!) */}
          <button
            type="button"
            onClick={() => onSelect('dashboard')}
            className="flex items-center gap-2.5 sm:gap-3 group shrink-0 text-left focus:outline-none min-w-0"
          >
            <div className="relative shrink-0">
              <img
                src="/buana-logo.jpg"
                alt="BUANA Bakery & Coffee"
                className="w-9 h-9 sm:w-11 sm:h-11 rounded-full object-cover ring-2 ring-amber-400/90 shadow-md group-hover:scale-105 transition-transform bg-black"
              />
              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-emerald-500 ring-2 ring-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm sm:text-base font-black tracking-tight text-slate-900 leading-none">
                  BUANA
                </span>
                <span className="px-1.5 py-0.5 rounded-md bg-gradient-to-r from-amber-100 to-orange-100 text-amber-800 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider border border-amber-200/80">
                  Audit SC
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] font-semibold text-slate-500 mt-0.5 leading-none truncate">
                Bakery &amp; Coffee <span className="hidden xs:inline sm:inline">• Audit Operasional</span>
              </p>
            </div>
          </button>

          {/* Center: Modern Floating Segmented Pill Navigation (Desktop) */}
          <nav
            aria-label="Navigasi utama"
            className="hidden lg:flex items-center gap-1 bg-slate-100/90 p-1.5 rounded-2xl border border-slate-200/80"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all duration-150 ${
                    isActive
                      ? item.activePill
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all ${
                      isActive ? item.activeIconBg : item.idleIconColor
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span>{item.label}</span>

                  {item.id === 'stores' && storeCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-sky-100 text-sky-700">
                      {storeCount}
                    </span>
                  )}
                  {item.id === 'history' && openIssuesCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500 text-white">
                      {openIssuesCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Crystal-Clear Cloud Refresh Pill + Primary CTA (Mobile & Desktop) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onSync}
              disabled={syncing}
              title={
                isCloudConfigured
                  ? 'Klik untuk memuat data terbaru dari semua karyawan (Cloud Real-Time)'
                  : 'Muat ulang data lokal'
              }
              className={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 rounded-xl border text-[11px] sm:text-xs font-bold transition-all active:scale-[0.98] disabled:opacity-75 ${
                isCloudConfigured
                  ? 'bg-emerald-50/90 hover:bg-emerald-100 border-emerald-200/90 text-emerald-900 shadow-sm shadow-emerald-500/5'
                  : 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-900'
              }`}
            >
              {isCloudConfigured ? (
                <span className="relative flex items-center justify-center shrink-0">
                  <Cloud className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-emerald-500 ring-1 ring-white" />
                </span>
              ) : (
                <HardDrive className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              )}
              <span className="sm:hidden">{syncing ? 'Sinkron…' : 'Update'}</span>
              <span className="hidden sm:inline">
                {syncing ? 'Memperbarui…' : isCloudConfigured ? 'Perbarui Data' : `Lokal (${storeCount})`}
              </span>
              {isCloudConfigured && (
                <span className="hidden xl:inline-flex items-center px-1.5 py-0.5 rounded-md bg-white/90 border border-emerald-200/80 text-[10px] font-extrabold text-emerald-700 tabular-nums">
                  {auditCount}
                </span>
              )}
              <RefreshCw
                className={`w-3.5 h-3.5 shrink-0 ${
                  isCloudConfigured ? 'text-emerald-600' : 'text-amber-600'
                } ${syncing ? 'animate-spin' : ''}`}
              />
            </button>

            <button
              type="button"
              onClick={() => onSelect('audit-form')}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-600 hover:from-emerald-400 hover:to-cyan-500 text-white text-xs font-extrabold shadow-md shadow-emerald-600/25 hover:shadow-lg transition-all"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span className="hidden sm:inline">Audit Baru</span>
              <span className="sm:hidden">Audit</span>
            </button>
          </div>
        </div>
      </header>

      {/* Bold Native-App Mobile Bottom Navigation Bar (BUANA Dark Espresso + Glowing Active Pill) */}
      <nav
        aria-label="Navigasi mobile"
        style={{ paddingBottom: 'max(0.6rem, env(safe-area-inset-bottom))' }}
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#17120F]/95 backdrop-blur-2xl border-t border-amber-400/25 rounded-t-[24px] px-2 pt-2 grid grid-cols-5 gap-1 shadow-[0_-10px_32px_rgba(15,23,42,0.24)]"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className="group relative flex flex-col items-center justify-center py-0.5 rounded-2xl active:scale-95 transition-all duration-150 focus:outline-none"
            >
              {/* Crisp icon capsule: vibrant gradient glow when active, clean elevated slate when idle */}
              <span
                className={`relative flex items-center justify-center w-12 h-8 rounded-2xl transition-all duration-200 ${
                  isActive
                    ? `${item.activeIconBg} scale-[1.04] ring-1 ring-white/25`
                    : 'bg-white/[0.06] text-stone-300 group-hover:bg-white/10 group-hover:text-white'
                }`}
              >
                <Icon className={`w-[21px] h-[21px] ${isActive ? 'stroke-[2.4]' : 'stroke-[2]'}`} />

                {item.id === 'stores' && storeCount > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-extrabold flex items-center justify-center tabular-nums ring-2 ring-[#17120F] ${
                      isActive ? 'bg-white text-sky-700' : 'bg-sky-500 text-white'
                    }`}
                  >
                    {storeCount}
                  </span>
                )}
                {item.id === 'history' && openIssuesCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-extrabold flex items-center justify-center tabular-nums bg-rose-500 text-white ring-2 ring-[#17120F]">
                    {openIssuesCount}
                  </span>
                )}
              </span>

              <span
                className={`text-[11px] mt-1 tracking-tight leading-none truncate max-w-full transition-colors ${
                  isActive ? 'font-extrabold text-white' : 'font-semibold text-stone-400 group-hover:text-stone-200'
                }`}
              >
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
