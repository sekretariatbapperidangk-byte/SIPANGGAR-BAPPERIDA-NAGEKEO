import React, { useState } from 'react';
import { Download, FileText, Printer } from 'lucide-react';
import { OFFICIAL_PROGRAMS, REPORT_TYPES } from '../config/appConfig';
import { formatPercent, formatRupiah } from '../services/calculationService';
import { exportBudgetRecordsToExcel } from '../services/excelProcessing';
import { exportReportToPdf, ReportTypeId } from '../services/pdfExportService';
import {
  AppConfig,
  DashboardSummary,
  ImportHistoryEntry,
  Snapshot,
} from '../types/budget';

interface LaporanPageProps {
  summary: DashboardSummary;
  activeSnapshot: Snapshot | null;
  history: ImportHistoryEntry[];
  config: AppConfig;
  selectedProgramKode: string;
  selectedSumberDana: string;
}

export const LaporanPage: React.FC<LaporanPageProps> = ({
  summary,
  activeSnapshot,
  history,
  config,
  selectedProgramKode,
  selectedSumberDana,
}) => {
  const [selectedReport, setSelectedReport] = useState<ReportTypeId>('ringkasan-program');

  const activeReportMeta =
    REPORT_TYPES.find((r) => r.id === selectedReport) ?? REPORT_TYPES[0];

  const filterProgramLabel =
    selectedProgramKode === 'ALL'
      ? 'Semua Program (4 Program Resmi)'
      : OFFICIAL_PROGRAMS.find((p) => p.kode === selectedProgramKode)?.nama ??
        selectedProgramKode;

  const handleExportPdf = () => {
    exportReportToPdf({
      reportType: selectedReport,
      reportTitle: activeReportMeta.label,
      summary,
      snapshot: activeSnapshot,
      history,
      config,
      filterProgramLabel,
      filterSumberDana:
        selectedSumberDana === 'ALL' ? 'Semua Sumber Dana' : selectedSumberDana,
    });
  };

  const handleExportExcel = () => {
    exportBudgetRecordsToExcel(
      activeSnapshot?.records ?? [],
      `SIPANGGAR_${selectedReport}_${activeSnapshot?.tahun ?? config.defaultTahun}.xlsx`,
      selectedReport
    );
  };

  return (
    <div className="space-y-6">
      {/* Report Selector Grid */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 print:hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Pusat Laporan Resmi SIPANGGAR
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Pilih jenis laporan instansi untuk ditinjau dan diekspor ke PDF atau Excel.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F1E36] px-4 py-2 text-xs font-semibold text-white hover:bg-[#172B4D] whitespace-nowrap"
            >
              <FileText className="h-4 w-4" />
              <span>Unduh PDF Resmi</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              <span>Ekspor Excel</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <Printer className="h-4 w-4" />
              <span>Cetak</span>
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
          {REPORT_TYPES.map((rep) => {
            const active = selectedReport === rep.id;
            return (
              <button
                key={rep.id}
                type="button"
                onClick={() => setSelectedReport(rep.id)}
                className={`rounded-lg border p-3.5 text-left transition-colors ${
                  active
                    ? 'border-blue-600 bg-blue-50/70'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-bold text-slate-900">{rep.label}</div>
                <div className="mt-1 text-[11px] text-slate-500 leading-relaxed">
                  {rep.deskripsi}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Live Print/Report Preview */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="border-b border-slate-200 pb-4">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Pemerintah Kabupaten Nagekeo · {config.instansi}
          </div>
          <h3 className="mt-1 text-lg font-bold text-slate-900">{activeReportMeta.label}</h3>
          <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-slate-600">
            <span>Tahun Anggaran {activeSnapshot?.tahun ?? config.defaultTahun}</span>
            <span aria-hidden="true">·</span>
            <span>{activeSnapshot?.periodeLabel ?? '-'}</span>
            <span aria-hidden="true">·</span>
            <span>{filterProgramLabel}</span>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
          {selectedReport === 'ringkasan-program' && (
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Kode</th>
                  <th className="px-3 py-2.5">Nama Program Resmi</th>
                  <th className="px-3 py-2.5 text-right">Pagu Induk</th>
                  <th className="px-3 py-2.5 text-right">Pagu Perubahan</th>
                  <th className="px-3 py-2.5 text-right">Realisasi SPJ</th>
                  <th className="px-3 py-2.5 text-right">Sisa Anggaran</th>
                  <th className="px-3 py-2.5 text-right">Serapan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.programs.map((p) => (
                  <tr key={p.programKode}>
                    <td className="px-3 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                      {p.programKode}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{p.programNama}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                      {formatRupiah(p.paguInduk)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap">
                      {formatRupiah(p.paguAnggaran)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-blue-700 tabular-nums whitespace-nowrap">
                      {formatRupiah(p.totalRealisasi)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                      {formatRupiah(p.sisaAnggaran)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold tabular-nums whitespace-nowrap">
                      {formatPercent(p.persentaseRealisasi)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {selectedReport === 'per-kegiatan' && (
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Kode</th>
                  <th className="px-3 py-2.5">Nama Kegiatan</th>
                  <th className="px-3 py-2.5 text-right">Pagu Perubahan</th>
                  <th className="px-3 py-2.5 text-right">Realisasi SPJ</th>
                  <th className="px-3 py-2.5 text-right">Sisa</th>
                  <th className="px-3 py-2.5 text-right">Serapan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.kegiatan.map((k) => (
                  <tr key={k.key}>
                    <td className="px-3 py-2.5 font-mono whitespace-nowrap">{k.kegiatanKode}</td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{k.kegiatanNama}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                      {formatRupiah(k.paguAnggaran)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-blue-700 whitespace-nowrap">
                      {formatRupiah(k.totalRealisasi)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                      {formatRupiah(k.sisaAnggaran)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap">
                      {formatPercent(k.persentaseRealisasi)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {(selectedReport === 'per-subkegiatan' || selectedReport === 'belum-rendah') && (
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Kode</th>
                  <th className="px-3 py-2.5">Subkegiatan</th>
                  <th className="px-3 py-2.5 text-right">Pagu Perubahan</th>
                  <th className="px-3 py-2.5 text-right">Realisasi SPJ</th>
                  <th className="px-3 py-2.5 text-right">Serapan</th>
                  <th className="px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(selectedReport === 'belum-rendah'
                  ? summary.subkegiatan.filter(
                      (s) => s.status === 'BELUM_TEREALISASI' || s.status === 'RENDAH'
                    )
                  : summary.subkegiatan
                ).map((s) => (
                  <tr key={s.key}>
                    <td className="px-3 py-2.5 font-mono whitespace-nowrap">
                      {s.subkegiatanKode}
                    </td>
                    <td className="px-3 py-2.5 text-slate-900">{s.subkegiatanNama}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                      {formatRupiah(s.paguAnggaran)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-blue-700 whitespace-nowrap">
                      {formatRupiah(s.totalRealisasi)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap">
                      {formatPercent(s.persentaseRealisasi)}
                    </td>
                    <td className="px-3 py-2.5 font-semibold whitespace-nowrap">
                      {s.status === 'BELUM_TEREALISASI'
                        ? 'Belum Terealisasi'
                        : s.status === 'RENDAH'
                        ? 'Realisasi Rendah'
                        : 'Realisasi Baik'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {selectedReport === 'per-rekening' && (
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Kode Rekening</th>
                  <th className="px-3 py-2.5">Uraian Belanja</th>
                  <th className="px-3 py-2.5">Sumber</th>
                  <th className="px-3 py-2.5 text-right">Pagu</th>
                  <th className="px-3 py-2.5 text-right">Realisasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(activeSnapshot?.records ?? []).slice(0, 60).map((r) => (
                  <tr key={r.compositeKey}>
                    <td className="px-3 py-2 font-mono whitespace-nowrap">{r.kodeRekening}</td>
                    <td className="px-3 py-2 text-slate-900">{r.uraian}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{r.sumberDana}</td>
                    <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">
                      {formatRupiah(r.paguPerubahan)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-blue-700 whitespace-nowrap">
                      {formatRupiah(r.totalRealisasi)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {selectedReport === 'triwulan' && (
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Triwulan</th>
                  <th className="px-3 py-2.5">Rentang Bulan</th>
                  <th className="px-3 py-2.5 text-right">Target Pagu</th>
                  <th className="px-3 py-2.5 text-right">Realisasi Periode</th>
                  <th className="px-3 py-2.5 text-right">Kumulatif</th>
                  <th className="px-3 py-2.5">Status Data</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.quarterly.points.map((pt) => (
                  <tr key={pt.triwulan}>
                    <td className="px-3 py-2.5 font-semibold">{pt.label}</td>
                    <td className="px-3 py-2.5">{pt.rentangBulan}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {formatRupiah(pt.paguTargetTriwulan)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {pt.realisasiTriwulan !== null
                        ? formatRupiah(pt.realisasiTriwulan)
                        : 'Belum Lengkap'}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {pt.realisasiKumulatif !== null
                        ? formatRupiah(pt.realisasiKumulatif)
                        : 'Belum Lengkap'}
                    </td>
                    <td className="px-3 py-2.5">
                      {pt.sumberData === 'HISTORIS_BULANAN' ? 'Tervalidasi' : 'Belum Lengkap'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {selectedReport === 'riwayat-impor' && (
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Waktu Unggah</th>
                  <th className="px-3 py-2.5">Periode</th>
                  <th className="px-3 py-2.5">Berkas</th>
                  <th className="px-3 py-2.5">Pengunggah</th>
                  <th className="px-3 py-2.5 text-right">Baris Valid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((h) => (
                  <tr key={h.id}>
                    <td className="px-3 py-2.5 tabular-nums whitespace-nowrap">
                      {new Date(h.uploadedAt).toLocaleString('id-ID')}
                    </td>
                    <td className="px-3 py-2.5">{h.periodeLabel}</td>
                    <td className="px-3 py-2.5">{h.fileName}</td>
                    <td className="px-3 py-2.5">{h.uploadedBy}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {h.totalBarisValid} / {h.totalBarisDibaca}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Signatory Block */}
        <div className="mt-8 flex justify-end text-xs text-slate-800">
          <div className="w-72">
            <div>{config.penandatanganJabatan}</div>
            <div className="mt-14 font-bold underline underline-offset-4">
              {config.penandatanganNama}
            </div>
            <div className="mt-0.5 tabular-nums">NIP. {config.penandatanganNip}</div>
          </div>
        </div>
      </section>
    </div>
  );
};
