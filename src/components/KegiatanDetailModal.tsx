import React from 'react';
import { ArrowRight, X } from 'lucide-react';
import { formatPercent, formatRupiah } from '../services/calculationService';
import { KegiatanSummary, SubkegiatanSummary } from '../types/budget';
import { BudgetProgressBar } from './BudgetProgressBar';
import { StatusBadge } from './StatusBadge';

interface KegiatanDetailModalProps {
  kegiatan: KegiatanSummary | null;
  targetPercent: number;
  rendahMaxPercent: number;
  onSelectSubkegiatan: (sub: SubkegiatanSummary) => void;
  onClose: () => void;
}

export const KegiatanDetailModal: React.FC<KegiatanDetailModalProps> = ({
  kegiatan,
  targetPercent,
  rendahMaxPercent,
  onSelectSubkegiatan,
  onClose,
}) => {
  if (!kegiatan) return null;

  const targetValue = kegiatan.paguAnggaran * (targetPercent / 100);
  const shortfall = Math.max(0, Math.round(targetValue - kegiatan.totalRealisasi));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-kegiatan-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-semibold text-blue-700">
                {kegiatan.kegiatanKode}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{kegiatan.programNama}</span>
            </div>
            <h2
              id="modal-kegiatan-title"
              className="mt-1 text-base sm:text-lg font-bold text-slate-900"
            >
              {kegiatan.kegiatanNama}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup rincian kegiatan"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Metrics Strip */}
        <div className="grid grid-cols-2 gap-4 border-b border-slate-200 bg-slate-50 px-6 py-4 sm:grid-cols-4">
          <div>
            <div className="text-xs text-slate-500">Pagu Aktif</div>
            <div className="mt-1 text-sm sm:text-base font-bold text-slate-900 tabular-nums">
              {formatRupiah(kegiatan.paguAnggaran)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Realisasi SPJ</div>
            <div className="mt-1 text-sm sm:text-base font-bold text-emerald-700 tabular-nums">
              {formatRupiah(kegiatan.totalRealisasi)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Capaian / Target</div>
            <div className="mt-1 text-sm sm:text-base font-bold text-slate-900 tabular-nums">
              {formatPercent(kegiatan.persentaseRealisasi)} / {targetPercent}%
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Kekurangan ke Target</div>
            <div className="mt-1 text-sm sm:text-base font-bold text-red-700 tabular-nums">
              {shortfall > 0 ? formatRupiah(shortfall) : 'Memenuhi Target'}
            </div>
          </div>
        </div>

        {/* Subkegiatan List */}
        <div className="flex-1 overflow-auto px-6 py-4">
          <div className="mb-3 text-xs font-semibold text-slate-600">
            Daftar Subkegiatan ({kegiatan.subkegiatanCount} subkegiatan)
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3.5 py-2.5">Kode</th>
                  <th className="px-3.5 py-2.5">Nama Subkegiatan</th>
                  <th className="px-3.5 py-2.5 text-right">Pagu Aktif</th>
                  <th className="px-3.5 py-2.5 text-right">Realisasi</th>
                  <th className="px-3.5 py-2.5 min-w-[130px]">Serapan</th>
                  <th className="px-3.5 py-2.5">Status</th>
                  <th className="px-3.5 py-2.5 text-right">Rekening</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {kegiatan.subkegiatanList.map((sub) => (
                  <tr key={sub.key} className="hover:bg-slate-50">
                    <td className="px-3.5 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                      {sub.subkegiatanKode}
                    </td>
                    <td className="px-3.5 py-2.5 font-medium text-slate-900">
                      {sub.subkegiatanNama}
                    </td>
                    <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-900 whitespace-nowrap">
                      {formatRupiah(sub.paguAnggaran)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right tabular-nums font-medium text-emerald-700 whitespace-nowrap">
                      {formatRupiah(sub.totalRealisasi)}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <BudgetProgressBar
                        percent={sub.persentaseRealisasi}
                        rendahMaxPercent={rendahMaxPercent}
                      />
                    </td>
                    <td className="px-3.5 py-2.5">
                      <StatusBadge status={sub.status} />
                    </td>
                    <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectSubkegiatan(sub)}
                        className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                      >
                        <span>{sub.jumlahRekening} Pos</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-200 px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#0A2558] px-4 py-2 text-xs font-semibold text-white hover:bg-[#113573]"
          >
            Tutup Pemeriksaan
          </button>
        </div>
      </div>
    </div>
  );
};
