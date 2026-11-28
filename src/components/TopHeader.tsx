import React from 'react';
import {
  BarChart3,
  Calendar,
  ChevronDown,
  Layers,
  Menu,
  Shield,
  UserCheck,
} from 'lucide-react';
import { PERIODE_OPTIONS } from '../config/appConfig';
import { NavPageId, PeriodMode, UserAccount } from '../types/budget';

interface TopHeaderProps {
  activePage: NavPageId;
  pageTitle: string;
  instansiName: string;
  appName: string;
  availableYears: number[];
  selectedYear: number;
  onChangeYear: (year: number) => void;
  selectedPeriod: PeriodMode;
  onChangePeriod: (period: PeriodMode) => void;
  currentUser: UserAccount;
  onOpenAccountModal: () => void;
  onOpenMobileMenu: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  activePage,
  pageTitle,
  instansiName,
  appName,
  availableYears,
  selectedYear,
  onChangeYear,
  selectedPeriod,
  onChangePeriod,
  currentUser,
  onOpenAccountModal,
  onOpenMobileMenu,
}) => {
  const headingText =
    activePage === 'dashboard' ? `Selamat Datang di ${appName}` : pageTitle;

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        {/* Left: Brand Trend Icon + Welcome / Active Page Heading */}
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
            <BarChart3 className="h-6 w-6" />
          </div>

          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-extrabold tracking-tight text-[#0A2558] truncate">
              {headingText}
            </h1>
            <p className="text-xs text-slate-500 truncate">
              Dashboard Pemantauan Anggaran dan Realisasi Keuangan · {instansiName}
            </p>
          </div>
        </div>

        {/* Right: Elevated Selector Cards & Profile */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {/* Tahun Anggaran Selector */}
          <label className="flex items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 shadow-xs cursor-pointer hover:border-blue-300 transition-colors">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#1565D8]">
              <Calendar className="h-4 w-4" />
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] font-medium text-slate-500 leading-none">
                Tahun Anggaran
              </span>
              <select
                value={selectedYear}
                onChange={(e) => onChangeYear(Number(e.target.value))}
                aria-label="Pilih Tahun Anggaran"
                className="mt-0.5 bg-transparent text-xs sm:text-sm font-bold text-slate-900 tabular-nums focus:outline-none cursor-pointer"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          </label>

          {/* Periode Selector */}
          <label className="flex items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 shadow-xs cursor-pointer hover:border-blue-300 transition-colors">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#1565D8]">
              <Layers className="h-4 w-4" />
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] font-medium text-slate-500 leading-none">
                Periode
              </span>
              <select
                value={selectedPeriod}
                onChange={(e) => onChangePeriod(e.target.value as PeriodMode)}
                aria-label="Pilih Periode Pelaporan"
                className="mt-0.5 max-w-[165px] sm:max-w-[205px] truncate bg-transparent text-xs sm:text-sm font-bold text-slate-900 focus:outline-none cursor-pointer"
              >
                {PERIODE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </label>

          {/* User Profile & Role Switcher */}
          <button
            type="button"
            onClick={onOpenAccountModal}
            className="flex items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white px-3 py-2 shadow-xs transition-colors hover:border-blue-300 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white ${
                currentUser.role === 'ADMIN' ? 'bg-[#0A2558]' : 'bg-[#1565D8]'
              }`}
            >
              {currentUser.role === 'ADMIN' ? (
                <Shield className="h-4 w-4" />
              ) : (
                <UserCheck className="h-4 w-4" />
              )}
            </div>
            <div className="hidden sm:block text-left">
              <div className="text-xs font-bold text-slate-900 leading-tight max-w-[130px] truncate">
                {currentUser.role === 'ADMIN' ? 'Admin Keuangan' : 'Pimpinan'}
              </div>
              <div className="text-[11px] text-slate-500 leading-tight max-w-[130px] truncate">
                {currentUser.namaLengkap}
              </div>
            </div>
            <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
          </button>
        </div>
      </div>
    </header>
  );
};
