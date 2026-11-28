import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import { formatRupiah } from '../services/calculationService';
import {
  buildHeadersForRow,
  computeSnapshotDiff,
  downloadImportTemplate,
  inspectExcelFile,
  parseSheetToBudgetRecords,
  suggestColumnMapping,
} from '../services/excelProcessing';
import {
  BudgetRecord,
  ColumnMappingConfig,
  ExcelSheetPreview,
  ImportHistoryEntry,
  Snapshot,
  SnapshotDiffSummary,
  ValidationIssue,
} from '../types/budget';

interface ImportExcelPageProps {
  activeSnapshot: Snapshot | null;
  currentUserName: string;
  defaultTahun: number;
  onCommitSnapshot: (
    snapshot: Snapshot,
    historyEntry: ImportHistoryEntry
  ) => Promise<{ syncMessage?: string }>;
  onGoToDashboard: () => void;
}

const MAPPING_FIELDS: Array<{ key: keyof Omit<ColumnMappingConfig, 'headerRowIndex'>; label: string; required?: boolean }> = [
  { key: 'kodeRekening', label: 'Kode Rekening', required: true },
  { key: 'uraian', label: 'Uraian Belanja', required: true },
  { key: 'paguPerubahan', label: 'Pagu Perubahan / Aktif', required: true },
  { key: 'totalSpj', label: 'Total Realisasi SPJ' },
  { key: 'sumberDana', label: 'Sumber Dana' },
  { key: 'paguInduk', label: 'Pagu Induk (Awal)' },
  { key: 'paguPergeseran', label: 'Pagu Pergeseran' },
  { key: 'spjLsGaji', label: 'SPJ LS Gaji' },
  { key: 'spjLsBarjas', label: 'SPJ LS Barjas' },
  { key: 'spjUpGuTu', label: 'SPJ UP/GU/TU' },
  { key: 'programNama', label: 'Kolom Program (Opsional)' },
  { key: 'kegiatanNama', label: 'Kolom Kegiatan (Opsional)' },
  { key: 'subkegiatanNama', label: 'Kolom Subkegiatan (Opsional)' },
];

export const ImportExcelPage: React.FC<ImportExcelPageProps> = ({
  activeSnapshot,
  currentUserName,
  defaultTahun,
  onCommitSnapshot,
  onGoToDashboard,
}) => {
  const [fileName, setFileName] = useState('');
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [previews, setPreviews] = useState<Record<string, ExcelSheetPreview>>({});
  const [selectedSheet, setSelectedSheet] = useState('');
  const [mapping, setMapping] = useState<ColumnMappingConfig | null>(null);

  const [tahun, setTahun] = useState<number>(defaultTahun);
  const [periodeLabel, setPeriodeLabel] = useState('Pembaruan Kertas Kerja Keuangan');
  const [triwulan, setTriwulan] = useState<'TW1' | 'TW2' | 'TW3' | 'TW4'>('TW4');
  const [isCumulative, setIsCumulative] = useState(true);
  const [bulanSnapshot, setBulanSnapshot] = useState<number>(12);
  const [catatan, setCatatan] = useState('');

  const [parsedRecords, setParsedRecords] = useState<BudgetRecord[] | null>(null);
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [totalScanned, setTotalScanned] = useState(0);
  const [diffSummary, setDiffSummary] = useState<SnapshotDiffSummary | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [isCommitting, setIsCommitting] = useState(false);

  const activePreview = selectedSheet ? previews[selectedSheet] : undefined;

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    setStatusMessage(null);
    setParsedRecords(null);
    setDiffSummary(null);
    setIssues([]);

    try {
      const inspected = await inspectExcelFile(file);
      if (inspected.sheetNames.length === 0) {
        setStatusMessage({
          tone: 'error',
          text: 'File Excel tidak memiliki sheet yang dapat dibaca.',
        });
        return;
      }
      const firstSheet = inspected.sheetNames[0];
      setFileName(file.name);
      setSheetNames(inspected.sheetNames);
      setPreviews(inspected.previews);
      setSelectedSheet(firstSheet);
      setMapping(inspected.previews[firstSheet].suggestedMapping);
    } catch (err) {
      setStatusMessage({
        tone: 'error',
        text: `Gagal membaca berkas Excel: ${
          err instanceof Error ? err.message : 'Format tidak valid'
        }`,
      });
    }
  };

  const handleSelectSheet = (sheet: string) => {
    setSelectedSheet(sheet);
    if (previews[sheet]) {
      setMapping(previews[sheet].suggestedMapping);
    }
    setParsedRecords(null);
    setDiffSummary(null);
  };

  const handleChangeHeaderRow = (rowIndex: number) => {
    if (!activePreview) return;
    const clamped = Math.max(0, Math.min(activePreview.rawRows.length - 1, rowIndex));
    const newHeaders = buildHeadersForRow(activePreview.rawRows, clamped);
    const nextMapping = suggestColumnMapping(newHeaders, clamped);
    setPreviews((prev) => ({
      ...prev,
      [selectedSheet]: {
        ...activePreview,
        headers: newHeaders,
        suggestedMapping: nextMapping,
      },
    }));
    setMapping(nextMapping);
    setParsedRecords(null);
    setDiffSummary(null);
  };

  const handlePreviewParse = () => {
    if (!activePreview || !mapping) return;
    const result = parseSheetToBudgetRecords({
      rawRows: activePreview.rawRows,
      mapping,
      tahun,
    });
    setParsedRecords(result.records);
    setIssues(result.issues);
    setTotalScanned(result.totalRowsScanned);

    if (result.records.length > 0) {
      setDiffSummary(computeSnapshotDiff(activeSnapshot, result.records));
      setStatusMessage({
        tone: 'info',
        text: `Pratinjau siap: ${result.records.length} pos rekening valid terbaca dari ${result.totalRowsScanned} baris.`,
      });
    } else {
      setDiffSummary(null);
      setStatusMessage({
        tone: 'error',
        text: 'Tidak ada baris rekening belanja valid yang terbaca. Periksa Baris Header dan Pemetaan Kolom.',
      });
    }
  };

  const handleCommit = async () => {
    if (!parsedRecords || parsedRecords.length === 0 || !diffSummary) return;
    const hasFatalError = issues.some((i) => i.severity === 'ERROR');
    if (hasFatalError) return;

    setIsCommitting(true);
    const totalPagu = parsedRecords.reduce((acc, r) => acc + r.paguPerubahan, 0);
    const totalRealisasi = parsedRecords.reduce((acc, r) => acc + r.totalRealisasi, 0);
    const totalSisa = totalPagu - totalRealisasi;
    const snapshotId = `snap-${tahun}-${Date.now()}`;
    const uploadedAt = new Date().toISOString();

    const newSnapshot: Snapshot = {
      id: snapshotId,
      tahun,
      periodeLabel: periodeLabel.trim() || `Pembaruan ${tahun}`,
      bulanSnapshot: isCumulative ? undefined : bulanSnapshot,
      triwulan,
      isCumulative,
      isActive: true,
      fileName: fileName || 'Kertas_Kerja.xlsx',
      sheetName: selectedSheet,
      uploadedAt,
      uploadedBy: currentUserName,
      records: parsedRecords,
      totalPagu,
      totalRealisasi,
      totalSisa,
      persentaseRealisasi: totalPagu > 0 ? (totalRealisasi / totalPagu) * 100 : 0,
      catatan: catatan.trim() || undefined,
    };

    const historyEntry: ImportHistoryEntry = {
      id: `hist-${Date.now()}`,
      snapshotId,
      tahun,
      periodeLabel: newSnapshot.periodeLabel,
      fileName: newSnapshot.fileName,
      sheetName: newSnapshot.sheetName,
      uploadedAt,
      uploadedBy: currentUserName,
      status: 'BERHASIL',
      totalBarisDibaca: totalScanned,
      totalBarisValid: parsedRecords.length,
      ringkasanDiff: {
        baru: diffSummary.baru,
        berubah: diffSummary.berubah,
        tidakBerubah: diffSummary.tidakBerubah,
        tidakDitemukan: diffSummary.tidakDitemukan,
      },
      catatan:
        catatan.trim() ||
        `Impor ${parsedRecords.length} pos rekening (${
          isCumulative ? 'Kumulatif' : 'Bulan Berjalan'
        }).`,
    };

    const res = await onCommitSnapshot(newSnapshot, historyEntry);
    setIsCommitting(false);
    setStatusMessage({
      tone: 'success',
      text: `Snapshot ${newSnapshot.periodeLabel} berhasil diaktifkan di Dashboard. ${
        res.syncMessage || ''
      }`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Step 1: Upload + Template */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              1. Unggah Kertas Kerja Keuangan (Excel)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Mendukung format kertas kerja berjenjang SIPD/LPJ maupun tabel datar (.xlsx, .xls,
              .csv).
            </p>
          </div>
          <button
            type="button"
            onClick={downloadImportTemplate}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            <span>Unduh Template Excel SIPANGGAR</span>
          </button>
        </div>

        <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 px-6 py-8 text-center transition-colors hover:border-blue-500 hover:bg-blue-50/40">
          <Upload className="h-8 w-8 text-[#0F1E36]" />
          <div className="mt-2 text-sm font-semibold text-slate-900">
            {fileName ? `Berkas dipilih: ${fileName}` : 'Pilih berkas Excel Kertas Kerja (.xlsx / .xls)'}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Data dibaca langsung di peramban menggunakan SheetJS sebelum divalidasi dan diterapkan.
          </p>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
          />
        </label>
      </section>

      {statusMessage && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border p-4 text-xs sm:text-sm ${
            statusMessage.tone === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : statusMessage.tone === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-blue-200 bg-blue-50 text-blue-900'
          }`}
        >
          {statusMessage.tone === 'error' ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <div className="flex-1">{statusMessage.text}</div>
          {statusMessage.tone === 'success' && (
            <button
              type="button"
              onClick={onGoToDashboard}
              className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
            >
              Lihat Dashboard
            </button>
          )}
        </div>
      )}

      {/* Step 2: Periode Metadata + Sheet & Column Mapping */}
      {activePreview && mapping && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              2. Konfigurasi Periode &amp; Pemetaan Kolom Sheet
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Tentukan sifat data (Kumulatif atau Bulan Berjalan) agar perhitungan triwulanan tetap
              akurat tanpa penghitungan ganda.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block text-xs">
              <span className="font-semibold text-slate-700">Tahun Anggaran</span>
              <input
                type="number"
                value={tahun}
                onChange={(e) => setTahun(Number(e.target.value) || defaultTahun)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
              />
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-slate-700">Label Periode Pelaporan</span>
              <input
                type="text"
                value={periodeLabel}
                onChange={(e) => setPeriodeLabel(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-slate-700">Triwulan Terkait</span>
              <select
                value={triwulan}
                onChange={(e) => setTriwulan(e.target.value as 'TW1' | 'TW2' | 'TW3' | 'TW4')}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="TW1">Triwulan I (Jan–Mar)</option>
                <option value="TW2">Triwulan II (Apr–Jun)</option>
                <option value="TW3">Triwulan III (Jul–Sep)</option>
                <option value="TW4">Triwulan IV (Okt–Des)</option>
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-slate-700">Jenis Nilai Realisasi</span>
              <select
                value={isCumulative ? 'CUMULATIVE' : 'MONTHLY'}
                onChange={(e) => setIsCumulative(e.target.value === 'CUMULATIVE')}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="CUMULATIVE">Nilai Kumulatif s.d. Periode Ini</option>
                <option value="MONTHLY">Nilai Bulan Berjalan (Inkremental)</option>
              </select>
            </label>
          </div>

          {!isCumulative && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-semibold text-slate-700">Bulan Snapshot (1–12)</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={bulanSnapshot}
                  onChange={(e) => setBulanSnapshot(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-slate-700">Catatan Pembaruan</span>
                <input
                  type="text"
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Misal: Realisasi bulan Mei tervalidasi bendahara"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
            </div>
          )}

          {/* Sheet & Header Selector */}
          <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="font-semibold text-slate-700">Pilih Sheet Excel</span>
              <select
                value={selectedSheet}
                onChange={(e) => handleSelectSheet(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {sheetNames.map((s) => (
                  <option key={s} value={s}>
                    {s} ({previews[s]?.totalRows ?? 0} baris)
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-slate-700">
                Baris Header Tabel (1-indexed: baris ke-{mapping.headerRowIndex + 1})
              </span>
              <input
                type="number"
                min={1}
                max={Math.max(1, activePreview.totalRows)}
                value={mapping.headerRowIndex + 1}
                onChange={(e) => handleChangeHeaderRow((Number(e.target.value) || 1) - 1)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
              />
            </label>
          </div>

          {/* Column Mapping Grid */}
          <div>
            <h3 className="text-xs font-bold text-slate-800 mb-2.5">
              Pemetaan Kolom Otomatis (dapat disesuaikan manual)
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {MAPPING_FIELDS.map((field) => (
                <label key={field.key} className="block text-xs">
                  <span className="font-medium text-slate-700">
                    {field.label}
                    {field.required ? ' *' : ''}
                  </span>
                  <select
                    value={mapping[field.key]}
                    onChange={(e) =>
                      setMapping((prev) =>
                        prev ? { ...prev, [field.key]: e.target.value } : prev
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                  >
                    <option value="">— Tidak Dipetakan —</option>
                    {activePreview.headers.map((h) => (
                      <option key={h.colLetter} value={h.colLetter}>
                        Kolom {h.colLetter}: {h.label}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={handlePreviewParse}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F1E36] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#172B4D]"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>Proses &amp; Pratinjau Data</span>
            </button>
          </div>
        </section>
      )}

      {/* Step 3: Preview & Diff & Commit */}
      {parsedRecords && diffSummary && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                3. Hasil Validasi &amp; Perbandingan Snapshot
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Tinjau ringkasan perubahan sebelum mengaktifkan data ke seluruh dashboard.
              </p>
            </div>
            <button
              type="button"
              disabled={isCommitting || parsedRecords.length === 0}
              onClick={handleCommit}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{isCommitting ? 'Menyimpan...' : 'Terapkan ke Dashboard'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <div className="text-xs text-slate-500">Baris Valid</div>
              <div className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                {parsedRecords.length}
              </div>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5">
              <div className="text-xs text-emerald-800">Pos Baru</div>
              <div className="mt-1 text-lg font-bold text-emerald-800 tabular-nums">
                {diffSummary.baru}
              </div>
            </div>
            <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3.5">
              <div className="text-xs text-blue-800">Pos Berubah</div>
              <div className="mt-1 text-lg font-bold text-blue-800 tabular-nums">
                {diffSummary.berubah}
              </div>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5">
              <div className="text-xs text-amber-800">Peringatan Validasi</div>
              <div className="mt-1 text-lg font-bold text-amber-800 tabular-nums">
                {issues.length}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-lg border border-slate-200 p-3.5">
              <div className="text-slate-500">Total Pagu Perubahan Hasil Impor</div>
              <div className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                {formatRupiah(parsedRecords.reduce((a, r) => a + r.paguPerubahan, 0))}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 p-3.5">
              <div className="text-slate-500">Total Realisasi SPJ Hasil Impor</div>
              <div className="mt-1 text-base font-bold text-blue-700 tabular-nums">
                {formatRupiah(parsedRecords.reduce((a, r) => a + r.totalRealisasi, 0))}
              </div>
            </div>
          </div>

          {issues.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <div className="font-semibold mb-1.5">Catatan Validasi ({issues.length})</div>
              <ul className="max-h-36 overflow-y-auto space-y-1">
                {issues.slice(0, 20).map((iss) => (
                  <li key={iss.id}>
                    {iss.rowNumber ? `Baris ${iss.rowNumber}: ` : ''}
                    {iss.kodeRekening ? `[${iss.kodeRekening}] ` : ''}
                    {iss.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Kode Rekening</th>
                  <th className="px-3 py-2.5">Uraian Belanja</th>
                  <th className="px-3 py-2.5">Sumber</th>
                  <th className="px-3 py-2.5 text-right">Pagu Perubahan</th>
                  <th className="px-3 py-2.5 text-right">Realisasi SPJ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {parsedRecords.slice(0, 25).map((r) => (
                  <tr key={r.compositeKey}>
                    <td className="px-3 py-2 font-mono text-slate-700 whitespace-nowrap">
                      {r.kodeRekening}
                    </td>
                    <td className="px-3 py-2 text-slate-900">{r.uraian}</td>
                    <td className="px-3 py-2 text-slate-600 whitespace-nowrap">{r.sumberDana}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-slate-900 whitespace-nowrap">
                      {formatRupiah(r.paguPerubahan)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-blue-700 whitespace-nowrap">
                      {formatRupiah(r.totalRealisasi)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
