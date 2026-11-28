import React from 'react';
import { CalendarClock, Info, ShieldAlert } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatPercent, formatRupiah } from '../services/calculationService';
import { DashboardSummary, Snapshot } from '../types/budget';

interface MonitoringTriwulanPageProps {
  summary: DashboardSummary;
  snapshotsForYear: Snapshot[];
  selectedYear: number;
}

export const MonitoringTriwulanPage: React.FC<MonitoringTriwulanPageProps> = ({
  summary,
  snapshotsForYear,
  selectedYear,
}) => {
  const chartData = summary.quarterly.points.map((pt) => ({
    name: pt.label,
    target: Math.round(pt.paguTargetTriwulan),
    realisasi: pt.realisasiTriwulan !== null ? Math.round(pt.realisasiTriwulan) : 0,
  }));

  return (
    <div className="space-y-6">
      {/* Integrity Principle Notice */}
      <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs sm:text-sm text-blue-950">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
          <div>
            <h2 className="font-bold">
              Aturan Validasi Anti-Penghitungan Ganda (Kumulatif vs Bulan Berjalan)
            </h2>
            <p className="mt-1 leading-relaxed text-blue-900">
              Nilai realisasi kumulatif antarbulan tidak pernah dijumlahkan langsung. Perhitungan
              realisasi per triwulan hanya diambil dari snapshot <strong>Bulan Berjalan</strong>{' '}
              atau selisih (delta) antar-snapshot <strong>Kumulatif Triwulanan</strong> yang telah
              dikonfirmasi.
            </p>
            <p className="mt-1.5 font-semibold text-blue-950">{summary.quarterly.message}</p>
          </div>
        </div>
      </div>

      {/* 4 Quarterly Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summary.quarterly.points.map((pt) => (
          <div key={pt.triwulan} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-slate-900">{pt.label}</div>
                <div className="text-xs text-slate-500">{pt.rentangBulan}</div>
              </div>
              <CalendarClock className="h-4 w-4 text-slate-400" />
            </div>

            <div className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Target Pagu Triwulan</span>
                <span className="font-semibold text-slate-800 tabular-nums">
                  {formatRupiah(pt.paguTargetTriwulan)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Realisasi Triwulan</span>
                <span className="font-bold text-blue-700 tabular-nums">
                  {pt.realisasiTriwulan !== null
                    ? formatRupiah(pt.realisasiTriwulan)
                    : 'Belum Lengkap'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Posisi Kumulatif</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {pt.realisasiKumulatif !== null
                    ? formatRupiah(pt.realisasiKumulatif)
                    : 'Belum Lengkap'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Capaian Periode</span>
                <span className="font-semibold text-emerald-700 tabular-nums">
                  {pt.persentaseTriwulan !== null ? formatPercent(pt.persentaseTriwulan) : '-'}
                </span>
              </div>
            </div>

            <p className="mt-3 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 leading-relaxed">
              {pt.catatan}
            </p>
          </div>
        ))}
      </div>

      {/* Chart */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-base font-bold text-slate-900">
          Grafik Perkembangan Triwulan Tahun {selectedYear}
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Batang realisasi hanya terisi apabila data historis triwulanan telah diunggah dan
          divalidasi
        </p>
        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="name" tick={{ fill: '#334155', fontSize: 12 }} />
              <YAxis
                tickFormatter={(v: number) =>
                  v >= 1_000_000_000
                    ? `${(v / 1_000_000_000).toFixed(1)}M`
                    : `${Math.round(v / 1_000_000)}Jt`
                }
                tick={{ fill: '#475569', fontSize: 11 }}
                width={54}
              />
              <Tooltip
                formatter={(value: unknown, name: unknown) => [
                  formatRupiah(Number(value) || 0),
                  name === 'target' ? 'Target Pagu Triwulan' : 'Realisasi Triwulan',
                ]}
              />
              <Legend
                formatter={(v) => (v === 'target' ? 'Target Pagu Triwulan' : 'Realisasi Triwulan')}
              />
              <Bar dataKey="target" fill="#CBD5E1" radius={[4, 4, 0, 0]} maxBarSize={48} />
              <Bar dataKey="realisasi" fill="#1D4ED8" radius={[4, 4, 0, 0]} maxBarSize={48} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Snapshot Basis List */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4 text-slate-500" />
          <h3 className="text-base font-bold text-slate-900">
            Snapshot Tersedia untuk Tahun {selectedYear} ({snapshotsForYear.length})
          </h3>
        </div>
        <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-2.5">Periode</th>
                <th className="px-3 py-2.5">Jenis Data</th>
                <th className="px-3 py-2.5">Triwulan</th>
                <th className="px-3 py-2.5">Berkas Sumber</th>
                <th className="px-3 py-2.5 text-right">Realisasi SPJ</th>
                <th className="px-3 py-2.5">Status Aktif</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {snapshotsForYear.map((snap) => (
                <tr key={snap.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-medium text-slate-900">{snap.periodeLabel}</td>
                  <td className="px-3 py-2.5 text-slate-700">
                    {snap.isCumulative ? 'Kumulatif s.d. Periode' : 'Bulan Berjalan (Inkremental)'}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-slate-700">{snap.triwulan || '-'}</td>
                  <td className="px-3 py-2.5 text-slate-600">{snap.fileName}</td>
                  <td className="px-3 py-2.5 text-right font-semibold text-blue-700 tabular-nums">
                    {formatRupiah(snap.totalRealisasi)}
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-slate-700">
                    {snap.isActive ? 'Aktif di Dashboard' : 'Arsip Historis'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
