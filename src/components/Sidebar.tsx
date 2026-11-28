import React from 'react';
import {
  BarChart3,
  Clock,
  Database,
  FileSpreadsheet,
  FileText,
  History,
  LayoutDashboard,
  ListChecks,
  Settings,
  Wallet,
  X,
} from 'lucide-react';
import { SIDEBAR_MENU_ITEMS } from '../config/appConfig';
import { NavPageId, UserAccount } from '../types/budget';

interface SidebarProps {
  activePage: NavPageId;
  onNavigate: (page: NavPageId) => void;
  currentUser: UserAccount;
  instansiName: string;
  appName: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const ICON_MAP: Record<NavPageId, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  'data-anggaran': Wallet,
  'realisasi-keuangan': BarChart3,
  'monitoring-triwulan': Clock,
  'monitoring-subkegiatan': ListChecks,
  'master-data': Database,
  'import-excel': FileSpreadsheet,
  laporan: FileText,
  'riwayat-pembaruan': History,
  pengaturan: Settings,
};

const NagekeoScenicFooter: React.FC = () => (
  <div className="relative mt-auto overflow-hidden border-t border-white/10">
    <svg
      viewBox="0 0 260 135"
      className="block h-32 w-full object-cover"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0B2A63" />
          <stop offset="45%" stopColor="#1D6FD8" />
          <stop offset="100%" stopColor="#60A5FA" />
        </linearGradient>
        <linearGradient id="seaGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#0A2558" />
        </linearGradient>
      </defs>
      <rect width="260" height="135" fill="url(#skyGrad)" />
      <ellipse cx="55" cy="30" rx="34" ry="8" fill="#FFFFFF" opacity="0.22" />
      <ellipse cx="195" cy="24" rx="42" ry="9" fill="#FFFFFF" opacity="0.2" />
      <path d="M0 84 L45 60 L95 78 L150 48 L210 74 L260 56 L260 105 L0 105 Z" fill="#1E40AF" opacity="0.55" />
      <path d="M95 88 L154 32 L215 88 Z" fill="#1E3A8A" />
      <path d="M154 32 L175 60 L158 62 L146 70 L128 62 Z" fill="#3B82F6" opacity="0.35" />
      <path d="M0 80 Q40 64 85 82 T165 84 L165 135 L0 135 Z" fill="#15803D" />
      <path d="M125 90 Q185 74 260 86 L260 135 L125 135 Z" fill="url(#seaGrad)" />
      <path d="M0 98 Q60 88 115 104 L90 135 L0 135 Z" fill="#166534" />
      <rect width="260" height="28" fill="url(#skyGrad)" opacity="0.5" />
    </svg>
    <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0A2558] via-[#0A2558]/25 to-[#061534]/95" />
    <div className="absolute inset-x-0 bottom-2.5 px-3.5 text-center">
      <div className="text-[11px] font-bold italic leading-snug tracking-wide text-white drop-shadow">
        Nagekeo Maju, Mandiri dan Berdaya Saing berlandaskan Iman dan Budaya
      </div>
    </div>
  </div>
);

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onNavigate,
  currentUser,
  instansiName,
  appName,
  mobileOpen,
  onCloseMobile,
}) => {
  const visibleItems = SIDEBAR_MENU_ITEMS.filter(
    (item) => !item.hidden && item.allowedRoles.includes(currentUser.role)
  );

  const handleSelect = (id: NavPageId) => {
    onNavigate(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#0A275C] via-[#0B2B65] to-[#081E47] text-slate-100 select-none">
      {/* Mobile Close Trigger */}
      <div className="flex justify-end px-4 pt-3 lg:hidden">
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu navigasi"
          className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Centered Emblem & Brand Identity */}
      <div className="flex flex-col items-center px-5 pt-4 pb-4 text-center">
        <img
          src="/assets/aistudio/Lambang_Kabupaten_Nagekeo_e44b09ee.png"
          alt="Lambang Kabupaten Nagekeo"
          referrerPolicy="no-referrer"
          className="h-14 w-auto object-contain drop-shadow-sm"
        />
        <div className="mt-2.5 text-xl font-extrabold tracking-wide text-white">
          {appName}
        </div>
        <div className="mt-1 text-[11px] leading-snug text-blue-100/85">
          Sistem Informasi Pemantauan Anggaran dan Realisasi Keuangan
        </div>
      </div>

      <div className="mx-5 border-t border-white/15 py-2.5 text-center">
        <div className="text-xs font-bold tracking-wider text-white">BAPPERIDA</div>
        <div className="text-[11px] text-blue-100/80">
          {instansiName.replace(/^BAPPERIDA\s*/i, '') || 'Kabupaten Nagekeo'}
        </div>
      </div>

      {/* Navigation Links */}
      <nav
        className="flex-1 overflow-y-auto px-3.5 py-2 space-y-1 border-t border-white/10"
        aria-label="Navigasi Utama"
      >
        {visibleItems.map((item) => {
          const Icon = ICON_MAP[item.id];
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13px] font-medium transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-gradient-to-r from-[#1778F2] to-[#0F62D4] text-white font-semibold shadow-md shadow-blue-950/30'
                  : 'text-blue-100/85 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive ? 'text-white' : 'text-blue-200/80'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Scenic Nagekeo Footer */}
      <NagekeoScenicFooter />
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 print:hidden">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden print:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
