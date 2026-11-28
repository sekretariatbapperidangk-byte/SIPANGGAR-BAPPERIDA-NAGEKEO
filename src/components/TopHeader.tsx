import React from 'react';
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  Layers,
  LogOut,
  Menu,
  TrendingUp,
  UserRound,
} from 'lucide-react';
import { FASE_PAGU_OPTIONS } from '../config/appConfig';
import { FasePagu, NavPageId, UserAccount } from '../types/budget';

interface TopHeaderProps {
  activePage: NavPageId;
  pageTitle: string;
  availableYears: number[];
  selectedYear: number;
  onChangeYear: (year: number) => void;
  selectedFasePagu: FasePagu;
  onChangeFasePagu: (fase: FasePagu) => void;
  belowTargetCount: number;
  onClickPeringatan: () => void;
  currentUser: UserAccount;
  onOpenAccountModal: () => void;
  onLogout: () => void;
  onOpenMobileMenu: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  activePage,
  pageTitle,
  availableYears,
  selectedYear,
  onChangeYear,
  selectedFasePagu,
  onChangeFasePagu,
  belowTargetCount,
  onClickPeringatan,
  currentUser,
  onOpenAccountModal,
  onLogout,
  onOpenMobileMenu,
}) => {
  const headingText =
    activePage === 'dashboard' ? 'Selamat Datang di SIPANGGAR' : pageTitle;

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Left: Trend Icon + Title + 2-Line Description */}
        <div className="flex items-center gap-3.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Buka menu navigasi"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#1565D8] border border-blue-100">
            <TrendingUp className="h-5 w-5" />
          </div>

          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-extrabold tracking-tight text-[#0A2558] truncate">
              {headingText}
            </h1>
            <p className="text-xs text-slate-600 leading-tight truncate">
              Dashboard Pemantauan Anggaran dan Realisasi Keuangan
            </p>
            <p className="text-[11px] text-slate-500 leading-tight truncate">
              Badan Perencanaan Pembangunan, Riset dan Inovasi Daerah Kabupaten Nagekeo
            </p>
          </div>
        </div>

        {/* Right: Tahun Anggaran + Fase Pagu + Peringatan + Profile/Keluar */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {/* Tahun Anggaran */}
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 shadow-xs cursor-pointer hover:border-blue-300 transition-colors">
            <Calendar className="h-4 w-4 text-[#1565D8] shrink-0" />
            <div className="flex flex-col">
              <span className="text-[10px] font-medium text-slate-500 leading-none">
                Tahun Anggaran
              </span>
              <div className="mt-0.5 flex items-center">
                <select
                  value={selectedYear}
                  onChange={(e) => onChangeYear(Number(e.target.value))}
                  aria-label="Pilih Tahun Anggaran"
                  className="bg-transparent pr-1 text-xs font-bold text-slate-900 tabular-nums focus:outline-none cursor-pointer"
                >
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </label>

          {/* Fase Pagu */}
          <label className="flex items-center gap-2 rounded-xl border border-blue-400 bg-blue-50/40 px-3 py-1.5 shadow-xs cursor-pointer hover:border-blue-600 transition-colors">
            <Layers className="h-4 w-4 text-[#1565D8] shrink-0 hidden sm:block" />
            <div className="flex flex-col">
              <span className="text-[10px] font-semibold text-[#1565D8] leading-none">
                Fase Pagu
              </span>
              <select
                value={selectedFasePagu}
                onChange={(e) => onChangeFasePagu(e.target.value as FasePagu)}
                aria-label="Pilih Fase Pagu Anggaran"
                className="mt-0.5 bg-transparent pr-1 text-xs font-bold text-[#0F52B8] focus:outline-none cursor-pointer"
              >
                {FASE_PAGU_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </label>

          {/* Peringatan Button */}
          <button
            type="button"
            onClick={onClickPeringatan}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0"
          >
            <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
            <span className="tabular-nums">{belowTargetCount} Peringatan</span>
          </button>

          {/* User Profile & Explicit Keluar Action */}
          <div className="flex items-center rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden whitespace-nowrap shrink-0">
            <button
              type="button"
              onClick={onOpenAccountModal}
              title="Lihat profil akun dan ubah kata sandi"
              className="flex items-center gap-2.5 px-3 py-1.5 transition-colors hover:bg-slate-50"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#1565D8]">
                <UserRound className="h-4 w-4" />
              </div>
              <div className="hidden sm:block text-left">
                <div className="text-xs font-bold text-slate-900 leading-tight">
                  {currentUser.role === 'ADMIN' ? 'Admin Keuangan' : 'Pimpinan'}
                </div>
                <div className="text-[11px] text-slate-500 leading-tight max-w-[140px] truncate">
                  {currentUser.namaLengkap}
                </div>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="Keluar dari sesi SIPANGGAR"
              className="inline-flex items-center gap-1 border-l border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-700 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Keluar</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
