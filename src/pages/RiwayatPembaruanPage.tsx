import React, { useState } from 'react';
import { CheckCircle2, RotateCcw, Trash2 } from 'lucide-react';
import { formatPercent, formatRupiah } from '../services/calculationService';
import { ImportHistoryEntry, Snapshot, UserRole } from '../types/budget';

interface RiwayatPembaruanPageProps {
  snapshots: Snapshot[];
  history: ImportHistoryEntry[];
  userRole: UserRole;
  onActivateSnapshot: (snapshotId: string) => void;
  onDeleteSnapshot: (snapshotId: string) => void;
  onResetReference: () => void;
}

export const RiwayatPembaruanPage: React.FC<RiwayatPembaruanPageProps> = ({
  snapshots,
  history,
  userRole,
  onActivateSnapshot,
  onDeleteSnapshot,
  onResetReference,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="space-y-6">
      {/* Snapshot Versions */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Daftar Versi Snapshot Keuangan
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Kelola snapshot kertas kerja per tahun dan periode. Hanya satu snapshot yang aktif
              pada setiap tahun anggaran.
            </p>
          </div>

          {userRole === 'ADMIN' && (
            <div className="flex items-center gap-2">
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Pulihkan Data Acuan LPJ</span>
                </button>
              ) : (
                <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs">
                  <span className="font-medium text-red-900">Hapus unggahan lokal?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onResetReference();
                      setConfirmReset(false);
                    }}
                    className="rounded bg-red-700 px-2.5 py-1 font-semibold text-white hover:bg-red-800"
                  >
                    Ya, Pulihkan
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700"
                  >
                    Batal
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-3.5 py-2.5">Tahun</th>
                <th className="px-3.5 py-2.5">Periode &amp; Sumber Berkas</th>
                <th className="px-3.5 py-2.5">Jenis</th>
                <th className="px-3.5 py-2.5 text-right">Pagu Perubahan</th>
                <th className="px-3.5 py-2.5 text-right">Realisasi SPJ</th>
                <th className="px-3.5 py-2.5 text-right">Serapan</th>
                <th className="px-3.5 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {snapshots.map((snap) => (
                <tr key={snap.id} className="hover:bg-slate-50">
                  <td className="px-3.5 py-3 font-bold text-slate-900 tabular-nums">
                    {snap.tahun}
                  </td>
                  <td className="px-3.5 py-3">
                    <div className="font-semibold text-slate-900">{snap.periodeLabel}</div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {snap.fileName} · {snap.records.length} pos rekening
                    </div>
                  </td>
                  <td className="px-3.5 py-3 text-xs text-slate-700 whitespace-nowrap">
                    {snap.isCumulative ? 'Kumulatif' : 'Bulan Berjalan'}
                  </td>
                  <td className="px-3.5 py-3 text-right font-medium text-slate-900 tabular-nums whitespace-nowrap">
                    {formatRupiah(snap.totalPagu)}
                  </td>
                  <td className="px-3.5 py-3 text-right font-medium text-blue-700 tabular-nums whitespace-nowrap">
                    {formatRupiah(snap.totalRealisasi)}
                  </td>
                  <td className="px-3.5 py-3 text-right font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                    {formatPercent(snap.persentaseRealisasi)}
                  </td>
                  <td className="px-3.5 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      {snap.isActive ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Aktif</span>
                        </span>
                      ) : userRole === 'ADMIN' ? (
                        <button
                          type="button"
                          onClick={() => onActivateSnapshot(snap.id)}
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#0F1E36] hover:bg-slate-100"
                        >
                          Aktifkan
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Arsip</span>
                      )}
                      {userRole === 'ADMIN' && !snap.isReferenceSeed && (
                        <button
                          type="button"
                          onClick={() => onDeleteSnapshot(snap.id)}
                          aria-label="Hapus snapshot"
                          className="rounded-md border border-red-200 bg-white p-1.5 text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Audit Log */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">
          Log Riwayat Impor &amp; Pembaruan Data
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Catatan kronologis seluruh pengunggahan kertas kerja beserta ringkasan perubahan
          antar-versi.
        </p>

        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-semibold text-slate-600">
              <tr>
                <th className="px-3.5 py-2.5">Waktu Unggah</th>
                <th className="px-3.5 py-2.5">Periode</th>
                <th className="px-3.5 py-2.5">Berkas &amp; Sheet</th>
                <th className="px-3.5 py-2.5">Pengunggah</th>
                <th className="px-3.5 py-2.5 text-right">Baris Valid</th>
                <th className="px-3.5 py-2.5 text-right">Ringkasan Diff</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {history.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-3.5 py-2.5 text-slate-700 tabular-nums whitespace-nowrap">
                    {new Date(item.uploadedAt).toLocaleString('id-ID')}
                  </td>
                  <td className="px-3.5 py-2.5 font-medium text-slate-900">
                    {item.tahun} · {item.periodeLabel}
                  </td>
                  <td className="px-3.5 py-2.5">
                    <div className="text-slate-900">{item.fileName}</div>
                    <div className="text-[11px] text-slate-500">Sheet: {item.sheetName}</div>
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-700">{item.uploadedBy}</td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-900">
                    {item.totalBarisValid} / {item.totalBarisDibaca}
                  </td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-600 whitespace-nowrap">
                    +{item.ringkasanDiff.baru} baru · {item.ringkasanDiff.berubah} berubah ·{' '}
                    {item.ringkasanDiff.tidakBerubah} tetap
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
