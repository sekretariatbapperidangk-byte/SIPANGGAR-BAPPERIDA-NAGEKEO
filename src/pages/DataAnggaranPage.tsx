import React, { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { OFFICIAL_PROGRAMS } from '../config/appConfig';
import { formatPercent, formatRupiah } from '../services/calculationService';
import { exportBudgetRecordsToExcel } from '../services/excelProcessing';
import { BudgetRecord, Snapshot } from '../types/budget';

interface DataAnggaranPageProps {
  activeSnapshot: Snapshot | null;
  selectedProgramKode: string;
  onChangeProgramKode: (kode: string) => void;
  selectedSumberDana: string;
  onChangeSumberDana: (sd: string) => void;
  sumberDanaOptions: string[];
}

export const DataAnggaranPage: React.FC<DataAnggaranPageProps> = ({
  activeSnapshot,
  selectedProgramKode,
  onChangeProgramKode,
  selectedSumberDana,
  onChangeSumberDana,
  sumberDanaOptions,
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredRecords: BudgetRecord[] = useMemo(() => {
    const records = activeSnapshot?.records ?? [];
    const q = searchTerm.trim().toLowerCase();
    return records.filter((rec) => {
      if (selectedProgramKode !== 'ALL' && rec.programKode !== selectedProgramKode) return false;
      if (selectedSumberDana !== 'ALL' && rec.sumberDana !== selectedSumberDana) return false;
      if (!q) return true;
      return (
        rec.kodeRekening.toLowerCase().includes(q) ||
        rec.uraian.toLowerCase().includes(q) ||
        rec.subkegiatanNama.toLowerCase().includes(q) ||
        rec.kegiatanNama.toLowerCase().includes(q)
      );
    });
  }, [activeSnapshot, selectedProgramKode, selectedSumberDana, searchTerm]);

  const totals = useMemo(() => {
    return filteredRecords.reduce(
      (acc, r) => {
        acc.induk += r.paguInduk;
        acc.pergeseran += r.paguPergeseran;
        acc.perubahan += r.paguPerubahan;
        return acc;
      },
      { induk: 0, pergeseran: 0, perubahan: 0 }
    );
  }, [filteredRecords]);

  const selisihTotal = totals.perubahan - totals.induk;

  return (
    <div className="space-y-6">
      {/* Summary Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Pagu Induk (Awal)</div>
          <div className="mt-1.5 text-base xl:text-lg font-bold text-slate-900 tabular-nums whitespace-nowrap">
            {formatRupiah(totals.induk)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Pagu Pergeseran</div>
          <div className="mt-1.5 text-base xl:text-lg font-bold text-slate-900 tabular-nums whitespace-nowrap">
            {formatRupiah(totals.pergeseran)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Pagu Perubahan (Aktif)</div>
          <div className="mt-1.5 text-base xl:text-lg font-bold text-blue-700 tabular-nums whitespace-nowrap">
            {formatRupiah(totals.perubahan)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Selisih Induk → Perubahan</div>
          <div
            className={`mt-1.5 text-base xl:text-lg font-bold tabular-nums whitespace-nowrap ${
              selisihTotal >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {selisihTotal >= 0 ? '+' : ''}
            {formatRupiah(selisihTotal)}
          </div>
        </div>
      </div>

      {/* Filter & Export Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari rekening, uraian, subkegiatan..."
                className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-xs sm:text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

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

            <select
              value={selectedSumberDana}
              onChange={(e) => onChangeSumberDana(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800"
            >
              <option value="ALL">Semua Sumber Dana</option>
              {sumberDanaOptions.map((sd) => (
                <option key={sd} value={sd}>
                  {sd}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() =>
              exportBudgetRecordsToExcel(
                filteredRecords,
                `SIPANGGAR_Data_Anggaran_${activeSnapshot?.tahun ?? 2026}.xlsx`,
                'Data_Anggaran'
              )
            }
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            <span>Ekspor Excel ({filteredRecords.length} baris)</span>
          </button>
        </div>

        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-2.5 w-10">No</th>
                <th className="px-3 py-2.5">Kode Rekening</th>
                <th className="px-3 py-2.5 min-w-[230px]">Uraian Belanja &amp; Subkegiatan</th>
                <th className="px-3 py-2.5">Sumber Dana</th>
                <th className="px-3 py-2.5 text-right">Pagu Induk</th>
                <th className="px-3 py-2.5 text-right">Pagu Pergeseran</th>
                <th className="px-3 py-2.5 text-right">Pagu Perubahan</th>
                <th className="px-3 py-2.5 text-right">Selisih</th>
                <th className="px-3 py-2.5 text-right">Serapan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredRecords.map((rec, idx) => {
                const delta = rec.paguPerubahan - rec.paguInduk;
                return (
                  <tr key={rec.compositeKey} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 text-slate-500 tabular-nums">{idx + 1}</td>
                    <td className="px-3 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                      {rec.kodeRekening}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-900">{rec.uraian}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {rec.subkegiatanKode} · {rec.subkegiatanNama}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">
                      {rec.sumberDana}
                    </td>
                    <td className="px-3 py-2.5 text-right text-slate-700 tabular-nums whitespace-nowrap">
                      {formatRupiah(rec.paguInduk)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-slate-700 tabular-nums whitespace-nowrap">
                      {formatRupiah(rec.paguPergeseran)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatRupiah(rec.paguPerubahan)}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right font-medium tabular-nums whitespace-nowrap ${
                        delta > 0
                          ? 'text-emerald-700'
                          : delta < 0
                          ? 'text-red-700'
                          : 'text-slate-400'
                      }`}
                    >
                      {delta === 0 ? '0' : `${delta > 0 ? '+' : ''}${formatRupiah(delta)}`}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-blue-700 tabular-nums whitespace-nowrap">
                      {formatPercent(rec.persentaseRealisasi)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
