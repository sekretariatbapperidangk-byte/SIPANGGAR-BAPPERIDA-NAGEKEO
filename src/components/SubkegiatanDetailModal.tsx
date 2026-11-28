import React from 'react';
import { X } from 'lucide-react';
import { formatPercent, formatRupiah } from '../services/calculationService';
import { SubkegiatanSummary } from '../types/budget';
import { BudgetProgressBar } from './BudgetProgressBar';
import { StatusBadge } from './StatusBadge';

interface SubkegiatanDetailModalProps {
  subkegiatan: SubkegiatanSummary | null;
  rendahMaxPercent: number;
  onClose: () => void;
}

export const SubkegiatanDetailModal: React.FC<SubkegiatanDetailModalProps> = ({
  subkegiatan,
  rendahMaxPercent,
  onClose,
}) => {
  if (!subkegiatan) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-subkeg-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-700">
                {subkegiatan.subkegiatanKode}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{subkegiatan.programNama}</span>
            </div>
            <h2
              id="modal-subkeg-title"
              className="mt-1 text-base sm:text-lg font-bold text-slate-900"
            >
              {subkegiatan.subkegiatanNama}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Kegiatan: {subkegiatan.kegiatanNama}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup rincian subkegiatan"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 gap-4 border-b border-slate-200 bg-slate-50 px-6 py-4 sm:grid-cols-4">
          <div>
            <div className="text-xs text-slate-500">Pagu Perubahan</div>
            <div className="mt-1 text-sm sm:text-base font-bold text-slate-900 tabular-nums">
              {formatRupiah(subkegiatan.paguAnggaran)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Total Realisasi SPJ</div>
            <div className="mt-1 text-sm sm:text-base font-bold text-blue-700 tabular-nums">
              {formatRupiah(subkegiatan.totalRealisasi)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Sisa Anggaran</div>
            <div className="mt-1 text-sm sm:text-base font-bold text-slate-900 tabular-nums">
              {formatRupiah(subkegiatan.sisaAnggaran)}
            </div>
          </div>
          <div className="flex flex-col justify-between gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">Status</span>
              <StatusBadge status={subkegiatan.status} />
            </div>
            <BudgetProgressBar
              percent={subkegiatan.persentaseRealisasi}
              rendahMaxPercent={rendahMaxPercent}
            />
          </div>
        </div>

        {/* Table Body */}
        <div className="flex-1 overflow-auto px-6 py-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              Rincian Rekening Belanja ({subkegiatan.jumlahRekening} pos rekening)
            </span>
            <span>Sumber Dana: {subkegiatan.sumberDanaList.join(', ')}</span>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Kode Rekening</th>
                  <th className="px-3 py-2.5">Uraian Belanja</th>
                  <th className="px-3 py-2.5">Sumber</th>
                  <th className="px-3 py-2.5 text-right">Pagu Perubahan</th>
                  <th className="px-3 py-2.5 text-right">Realisasi SPJ</th>
                  <th className="px-3 py-2.5 text-right">Sisa</th>
                  <th className="px-3 py-2.5 text-right">Serapan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {subkegiatan.records.map((rec) => (
                  <tr key={rec.compositeKey} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {rec.kodeRekening}
                    </td>
                    <td className="px-3 py-2.5 text-slate-800">{rec.uraian}</td>
                    <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                      {rec.sumberDana}
                    </td>
                    <td className="px-3 py-2.5 text-right font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {formatRupiah(rec.paguPerubahan)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-medium text-blue-700 tabular-nums whitespace-nowrap">
                      {formatRupiah(rec.totalRealisasi)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-slate-700 tabular-nums whitespace-nowrap">
                      {formatRupiah(rec.sisaAnggaran)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                      {formatPercent(rec.persentaseRealisasi)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-200 px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#0F1E36] px-4 py-2 text-xs font-semibold text-white hover:bg-[#182E52]"
          >
            Tutup Rincian
          </button>
        </div>
      </div>
    </div>
  );
};
