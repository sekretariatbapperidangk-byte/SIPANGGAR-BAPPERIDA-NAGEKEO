import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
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
import { TREASURY_RECONCILIATION_SUMMARY } from '../data/referenceLpjData';
import { formatPercent, formatRupiah } from '../services/calculationService';
import { DashboardSummary, Snapshot } from '../types/budget';

interface RealisasiKeuanganPageProps {
  activeSnapshot: Snapshot | null;
  summary: DashboardSummary;
  selectedProgramKode: string;
  selectedSumberDana: string;
}

export const RealisasiKeuanganPage: React.FC<RealisasiKeuanganPageProps> = ({
  activeSnapshot,
  summary,
  selectedProgramKode,
  selectedSumberDana,
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredRecords = useMemo(() => {
    const records = activeSnapshot?.records ?? [];
    const q = searchTerm.trim().toLowerCase();
    return records.filter((r) => {
      if (selectedProgramKode !== 'ALL' && r.programKode !== selectedProgramKode) return false;
      if (selectedSumberDana !== 'ALL' && r.sumberDana !== selectedSumberDana) return false;
      if (!q) return true;
      return (
        r.kodeRekening.toLowerCase().includes(q) ||
        r.uraian.toLowerCase().includes(q) ||
        r.subkegiatanNama.toLowerCase().includes(q)
      );
    });
  }, [activeSnapshot, selectedProgramKode, selectedSumberDana, searchTerm]);

  const spjTotals = useMemo(
    () =>
      filteredRecords.reduce(
        (acc, r) => {
          acc.lsGaji += r.spjLsGaji;
          acc.lsBarjas += r.spjLsBarjas;
          acc.upGuTu += r.spjUpGuTu;
          acc.total += r.totalRealisasi;
          acc.pagu += r.paguPerubahan;
          return acc;
        },
        { lsGaji: 0, lsBarjas: 0, upGuTu: 0, total: 0, pagu: 0 }
      ),
    [filteredRecords]
  );

  return (
    <div className="space-y-6">
      {/* SPJ Component Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">SPJ LS Gaji</div>
          <div className="mt-1.5 text-base xl:text-lg font-bold text-slate-900 tabular-nums whitespace-nowrap">
            {formatRupiah(spjTotals.lsGaji)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Belanja pegawai gaji &amp; tunjangan</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">SPJ LS Barjas &amp; Modal</div>
          <div className="mt-1.5 text-base xl:text-lg font-bold text-slate-900 tabular-nums whitespace-nowrap">
            {formatRupiah(spjTotals.lsBarjas)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Belanja barang, jasa, dan modal</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">SPJ UP / GU / TU</div>
          <div className="mt-1.5 text-base xl:text-lg font-bold text-slate-900 tabular-nums whitespace-nowrap">
            {formatRupiah(spjTotals.upGuTu)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Uang persediaan &amp; ganti uang</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total Realisasi SPJ</div>
          <div className="mt-1.5 text-base xl:text-lg font-bold text-blue-700 tabular-nums whitespace-nowrap">
            {formatRupiah(spjTotals.total)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {formatPercent(spjTotals.pagu > 0 ? (spjTotals.total / spjTotals.pagu) * 100 : 0)} dari
            pagu perubahan
          </div>
        </div>
      </div>

      {/* Chart by Sumber Dana + LPJ Treasury Summary */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="xl:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">
            Realisasi Keuangan per Sumber Dana
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Perbandingan pagu perubahan terhadap realisasi SPJ menurut sumber pendanaan
          </p>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.sumberDana} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="sumberDana" tick={{ fill: '#334155', fontSize: 12 }} />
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
                    name === 'paguAnggaran' ? 'Pagu Perubahan' : 'Realisasi SPJ',
                  ]}
                />
                <Legend
                  formatter={(v) => (v === 'paguAnggaran' ? 'Pagu Perubahan' : 'Realisasi SPJ')}
                />
                <Bar dataKey="paguAnggaran" fill="#CBD5E1" radius={[4, 4, 0, 0]} maxBarSize={44} />
                <Bar dataKey="totalRealisasi" fill="#1D4ED8" radius={[4, 4, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">
            Rekonsiliasi Kas &amp; Pajak Bendahara (Acuan LPJ)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Ringkasan penerimaan SP2D, potongan pajak, dan saldo kas sesuai halaman 14 LPJ resmi
          </p>

          <dl className="mt-4 divide-y divide-slate-100 text-xs sm:text-sm">
            <div className="flex justify-between py-2">
              <dt className="text-slate-600">SP2D yang diterima (LS/UP/GU/TU)</dt>
              <dd className="font-semibold text-slate-900 tabular-nums">
                {formatRupiah(TREASURY_RECONCILIATION_SUMMARY.sp2dPenerimaan)}
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-slate-600">Potongan Pajak (PPN, PPh 21/22/23)</dt>
              <dd className="font-medium text-slate-800 tabular-nums">
                {formatRupiah(
                  TREASURY_RECONCILIATION_SUMMARY.potonganPajak.ppn +
                    TREASURY_RECONCILIATION_SUMMARY.potonganPajak.pph21 +
                    TREASURY_RECONCILIATION_SUMMARY.potonganPajak.pph22 +
                    TREASURY_RECONCILIATION_SUMMARY.potonganPajak.pph23
                )}
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-slate-600">Penerimaan Lain-Lain (Catering)</dt>
              <dd className="font-medium text-slate-800 tabular-nums">
                {formatRupiah(TREASURY_RECONCILIATION_SUMMARY.lainLainPenerimaan)}
              </dd>
            </div>
            <div className="flex justify-between py-2 bg-slate-50 px-2 rounded">
              <dt className="font-semibold text-slate-800">Jumlah Penerimaan</dt>
              <dd className="font-bold text-slate-900 tabular-nums">
                {formatRupiah(TREASURY_RECONCILIATION_SUMMARY.jumlahPenerimaan)}
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-slate-600">SPJ disahkan Bendahara</dt>
              <dd className="font-semibold text-blue-700 tabular-nums">
                {formatRupiah(TREASURY_RECONCILIATION_SUMMARY.spjPengeluaran)}
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-slate-600">Jumlah Pengeluaran</dt>
              <dd className="font-semibold text-slate-900 tabular-nums">
                {formatRupiah(TREASURY_RECONCILIATION_SUMMARY.jumlahPengeluaran)}
              </dd>
            </div>
            <div className="flex justify-between py-2.5 bg-emerald-50 px-2 rounded mt-1">
              <dt className="font-semibold text-emerald-900">Saldo Kas Akhir</dt>
              <dd className="font-bold text-emerald-800 tabular-nums">
                {formatRupiah(TREASURY_RECONCILIATION_SUMMARY.saldoKas)}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Realization Ledger Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">
            Rincian Realisasi SPJ per Rekening Belanja
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari kode rekening atau uraian..."
              className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-xs sm:text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-2.5">Kode Rekening</th>
                <th className="px-3 py-2.5 min-w-[220px]">Uraian Belanja</th>
                <th className="px-3 py-2.5">Sumber</th>
                <th className="px-3 py-2.5 text-right">Pagu Perubahan</th>
                <th className="px-3 py-2.5 text-right">Total SPJ</th>
                <th className="px-3 py-2.5 text-right">Sisa Anggaran</th>
                <th className="px-3 py-2.5 text-right">Serapan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredRecords.map((r) => (
                <tr key={r.compositeKey} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                    {r.kodeRekening}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-medium text-slate-900">{r.uraian}</div>
                    <div className="mt-0.5 text-[11px] text-slate-500">{r.subkegiatanNama}</div>
                  </td>
                  <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">{r.sumberDana}</td>
                  <td className="px-3 py-2.5 text-right text-slate-900 tabular-nums whitespace-nowrap">
                    {formatRupiah(r.paguPerubahan)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold text-blue-700 tabular-nums whitespace-nowrap">
                    {formatRupiah(r.totalRealisasi)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-slate-700 tabular-nums whitespace-nowrap">
                    {formatRupiah(r.sisaAnggaran)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                    {formatPercent(r.persentaseRealisasi)}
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
