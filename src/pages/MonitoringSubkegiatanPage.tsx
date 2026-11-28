import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { BudgetProgressBar } from '../components/BudgetProgressBar';
import { StatusBadge } from '../components/StatusBadge';
import { SubkegiatanDetailModal } from '../components/SubkegiatanDetailModal';
import { OFFICIAL_PROGRAMS } from '../config/appConfig';
import { formatRupiah } from '../services/calculationService';
import { DashboardSummary, SubkegiatanStatus, SubkegiatanSummary } from '../types/budget';

interface MonitoringSubkegiatanPageProps {
  summary: DashboardSummary;
  rendahMaxPercent: number;
  selectedProgramKode: string;
  onChangeProgramKode: (kode: string) => void;
}

export const MonitoringSubkegiatanPage: React.FC<MonitoringSubkegiatanPageProps> = ({
  summary,
  rendahMaxPercent,
  selectedProgramKode,
  onChangeProgramKode,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | SubkegiatanStatus>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [detailSubkeg, setDetailSubkeg] = useState<SubkegiatanSummary | null>(null);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return summary.subkegiatan.filter((s) => {
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.subkegiatanNama.toLowerCase().includes(q) ||
        s.subkegiatanKode.toLowerCase().includes(q) ||
        s.kegiatanNama.toLowerCase().includes(q)
      );
    });
  }, [summary.subkegiatan, statusFilter, searchTerm]);

  return (
    <div className="space-y-6">
      {/* Status Summary Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-red-200 bg-white p-4">
          <div className="text-xs font-medium text-red-700">Belum Terealisasi (0%)</div>
          <div className="mt-1.5 text-2xl font-bold text-red-700 tabular-nums">
            {summary.statusCounts.belumTerealisasi}
          </div>
          <div className="mt-1 text-xs text-slate-500">Perlu percepatan SPJ</div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-white p-4">
          <div className="text-xs font-medium text-amber-800">
            Realisasi Rendah (&lt; {rendahMaxPercent}%)
          </div>
          <div className="mt-1.5 text-2xl font-bold text-amber-700 tabular-nums">
            {summary.statusCounts.rendah}
          </div>
          <div className="mt-1 text-xs text-slate-500">Di bawah ambang batas baik</div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-white p-4">
          <div className="text-xs font-medium text-emerald-800">
            Realisasi Baik (&ge; {rendahMaxPercent}%)
          </div>
          <div className="mt-1.5 text-2xl font-bold text-emerald-700 tabular-nums">
            {summary.statusCounts.baik}
          </div>
          <div className="mt-1 text-xs text-slate-500">Serapan sesuai target</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-600">Total Subkegiatan</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {summary.statusCounts.total}
          </div>
          <div className="mt-1 text-xs text-slate-500">Tercatat pada periode aktif</div>
        </div>
      </div>

      {/* Filters & Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { id: 'ALL', label: 'Semua' },
                { id: 'BELUM_TEREALISASI', label: 'Belum Terealisasi' },
                { id: 'RENDAH', label: 'Realisasi Rendah' },
                { id: 'BAIK', label: 'Realisasi Baik' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedProgramKode}
              onChange={(e) => onChangeProgramKode(e.target.value)}
              className="max-w-[240px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800"
            >
              <option value="ALL">Semua Program Resmi</option>
              {OFFICIAL_PROGRAMS.map((p) => (
                <option key={p.kode} value={p.kode}>
                  {p.kode} — {p.nama}
                </option>
              ))}
            </select>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari subkegiatan..."
                className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-xs sm:text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-3 w-10">No</th>
                <th className="px-3 py-3 min-w-[200px]">Program &amp; Kegiatan</th>
                <th className="px-3 py-3 min-w-[240px]">Subkegiatan</th>
                <th className="px-3 py-3 text-right">Pagu Anggaran</th>
                <th className="px-3 py-3 text-right">Realisasi SPJ</th>
                <th className="px-3 py-3 text-right">Sisa Anggaran</th>
                <th className="px-3 py-3 min-w-[140px]">Persentase</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filtered.map((sub, idx) => (
                <tr key={sub.key} className="hover:bg-slate-50">
                  <td className="px-3 py-3 text-slate-500 tabular-nums">{idx + 1}</td>
                  <td className="px-3 py-3 align-top">
                    <div className="text-xs font-semibold text-slate-800">{sub.programNama}</div>
                    <div className="mt-0.5 text-xs text-slate-500">{sub.kegiatanNama}</div>
                  </td>
                  <td className="px-3 py-3 align-top">
                    <div className="font-mono text-[11px] font-semibold text-slate-500">
                      {sub.subkegiatanKode}
                    </div>
                    <div className="mt-0.5 font-medium text-slate-900">{sub.subkegiatanNama}</div>
                  </td>
                  <td className="px-3 py-3 text-right font-medium text-slate-900 tabular-nums whitespace-nowrap align-top">
                    {formatRupiah(sub.paguAnggaran)}
                  </td>
                  <td className="px-3 py-3 text-right font-medium text-blue-700 tabular-nums whitespace-nowrap align-top">
                    {formatRupiah(sub.totalRealisasi)}
                  </td>
                  <td className="px-3 py-3 text-right text-slate-700 tabular-nums whitespace-nowrap align-top">
                    {formatRupiah(sub.sisaAnggaran)}
                  </td>
                  <td className="px-3 py-3 align-top">
                    <BudgetProgressBar
                      percent={sub.persentaseRealisasi}
                      rendahMaxPercent={rendahMaxPercent}
                    />
                  </td>
                  <td className="px-3 py-3 align-top">
                    <StatusBadge status={sub.status} />
                  </td>
                  <td className="px-3 py-3 text-right align-top">
                    <button
                      type="button"
                      onClick={() => setDetailSubkeg(sub)}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F1E36] hover:bg-slate-100"
                    >
                      Rincian
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <SubkegiatanDetailModal
        subkegiatan={detailSubkeg}
        rendahMaxPercent={rendahMaxPercent}
        onClose={() => setDetailSubkeg(null)}
      />
    </div>
  );
};
