import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AppConfig, DashboardSummary, ImportHistoryEntry, Snapshot } from '../types/budget';
import { formatPercent, formatRupiah } from './calculationService';

export type ReportTypeId =
  | 'ringkasan-program'
  | 'per-kegiatan'
  | 'per-subkegiatan'
  | 'per-rekening'
  | 'triwulan'
  | 'belum-rendah'
  | 'riwayat-impor';

export function exportReportToPdf(params: {
  reportType: ReportTypeId;
  reportTitle: string;
  summary: DashboardSummary;
  snapshot: Snapshot | null;
  history: ImportHistoryEntry[];
  config: AppConfig;
  filterProgramLabel: string;
  filterSumberDana: string;
}): void {
  const {
    reportType,
    reportTitle,
    summary,
    snapshot,
    history,
    config,
    filterProgramLabel,
    filterSumberDana,
  } = params;

  const isLandscape =
    reportType === 'per-rekening' ||
    reportType === 'per-subkegiatan' ||
    reportType === 'belum-rendah' ||
    reportType === 'ringkasan-program';

  const doc = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const printedDate = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  // Institutional Header
  doc.setFillColor(15, 30, 54);
  doc.rect(14, 10, pageWidth - 28, 18, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('PEMERINTAH KABUPATEN NAGEKEO', 18, 17);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    'BADAN PERENCANAAN PEMBANGUNAN, RISET DAN INOVASI DAERAH (BAPPERIDA)',
    18,
    22.5
  );
  doc.text('SIPANGGAR', pageWidth - 18, 19, { align: 'right' });

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(reportTitle.toUpperCase(), 14, 36);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const metaLine = `Tahun Anggaran: ${snapshot?.tahun ?? config.defaultTahun}  |  Periode: ${
    snapshot?.periodeLabel ?? 'Kumulatif Tahunan'
  }  |  Program: ${filterProgramLabel}  |  Sumber Dana: ${filterSumberDana}  |  Dicetak: ${printedDate}`;
  doc.text(metaLine, 14, 41.5, { maxWidth: pageWidth - 28 });

  // KPI Summary Strip
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  const kpiText = `Total Pagu Perubahan: ${formatRupiah(
    summary.totalPagu
  )}   |   Total Realisasi SPJ: ${formatRupiah(summary.totalRealisasi)} (${formatPercent(
    summary.persentaseRealisasi
  )})   |   Sisa Anggaran: ${formatRupiah(summary.totalSisa)}`;
  doc.text(kpiText, 14, 47.5);

  let head: string[][] = [];
  let body: (string | number)[][] = [];

  if (reportType === 'ringkasan-program') {
    head = [
      [
        'Kode',
        'Nama Program Resmi',
        'Pagu Induk',
        'Pagu Pergeseran',
        'Pagu Perubahan',
        'Realisasi SPJ',
        'Sisa Anggaran',
        'Serapan',
      ],
    ];
    body = summary.programs.map((p) => [
      p.programKode,
      p.programNama,
      formatRupiah(p.paguInduk),
      formatRupiah(p.paguPergeseran),
      formatRupiah(p.paguAnggaran),
      formatRupiah(p.totalRealisasi),
      formatRupiah(p.sisaAnggaran),
      formatPercent(p.persentaseRealisasi),
    ]);
  } else if (reportType === 'per-kegiatan') {
    head = [
      ['No', 'Kode Kegiatan', 'Nama Kegiatan', 'Subkeg', 'Pagu Perubahan', 'Realisasi SPJ', 'Sisa Anggaran', '%'],
    ];
    body = summary.kegiatan.map((k, i) => [
      i + 1,
      k.kegiatanKode,
      k.kegiatanNama,
      k.subkegiatanCount,
      formatRupiah(k.paguAnggaran),
      formatRupiah(k.totalRealisasi),
      formatRupiah(k.sisaAnggaran),
      formatPercent(k.persentaseRealisasi),
    ]);
  } else if (reportType === 'per-subkegiatan' || reportType === 'belum-rendah') {
    const filteredSubs =
      reportType === 'belum-rendah'
        ? summary.subkegiatan.filter(
            (s) => s.status === 'BELUM_TEREALISASI' || s.status === 'RENDAH'
          )
        : summary.subkegiatan;

    head = [
      ['No', 'Program', 'Subkegiatan', 'Pagu Anggaran', 'Realisasi SPJ', 'Sisa Anggaran', '%', 'Status'],
    ];
    body = filteredSubs.map((s, i) => [
      i + 1,
      s.programNama,
      `${s.subkegiatanKode} - ${s.subkegiatanNama}`,
      formatRupiah(s.paguAnggaran),
      formatRupiah(s.totalRealisasi),
      formatRupiah(s.sisaAnggaran),
      formatPercent(s.persentaseRealisasi),
      s.status === 'BELUM_TEREALISASI'
        ? 'Belum Terealisasi'
        : s.status === 'RENDAH'
        ? 'Realisasi Rendah'
        : 'Realisasi Baik',
    ]);
  } else if (reportType === 'per-rekening') {
    const recs = snapshot?.records ?? [];
    head = [
      ['No', 'Kode Rekening', 'Uraian Belanja', 'Sumber Dana', 'Pagu Perubahan', 'Realisasi SPJ', 'Sisa', '%'],
    ];
    body = recs.map((r, i) => [
      i + 1,
      r.kodeRekening,
      r.uraian,
      r.sumberDana,
      formatRupiah(r.paguPerubahan),
      formatRupiah(r.totalRealisasi),
      formatRupiah(r.sisaAnggaran),
      formatPercent(r.persentaseRealisasi),
    ]);
  } else if (reportType === 'triwulan') {
    head = [['Triwulan', 'Rentang Bulan', 'Target Pagu', 'Realisasi Periode', 'Kumulatif', 'Status Data']];
    body = summary.quarterly.points.map((q) => [
      q.label,
      q.rentangBulan,
      formatRupiah(q.paguTargetTriwulan),
      q.realisasiTriwulan !== null ? formatRupiah(q.realisasiTriwulan) : 'Belum Lengkap',
      q.realisasiKumulatif !== null ? formatRupiah(q.realisasiKumulatif) : 'Belum Lengkap',
      q.sumberData === 'HISTORIS_BULANAN' ? 'Tervalidasi' : 'Belum Lengkap',
    ]);
  } else {
    head = [['Tanggal Unggah', 'Periode', 'Nama Berkas', 'Pengunggah', 'Baris Valid', 'Status']];
    body = history.map((h) => [
      new Date(h.uploadedAt).toLocaleString('id-ID'),
      `${h.tahun} - ${h.periodeLabel}`,
      h.fileName,
      h.uploadedBy,
      `${h.totalBarisValid}/${h.totalBarisDibaca}`,
      h.status,
    ]);
  }

  autoTable(doc, {
    startY: 52,
    head,
    body,
    theme: 'grid',
    styles: {
      fontSize: 7.5,
      cellPadding: 2,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [15, 30, 54],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  const finalY =
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150) + 12;
  const pageHeight = doc.internal.pageSize.getHeight();
  const sigY = finalY + 32 > pageHeight ? (doc.addPage(), 25) : finalY;

  const sigX = pageWidth - 78;
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Mbay, ${printedDate}`, sigX, sigY);
  doc.text(config.penandatanganJabatan, sigX, sigY + 4.5);
  doc.setFont('helvetica', 'bold');
  doc.text(config.penandatanganNama, sigX, sigY + 21);
  doc.setFont('helvetica', 'normal');
  doc.text(`NIP. ${config.penandatanganNip}`, sigX, sigY + 25.5);

  const safeSlug = reportType.replace(/[^a-z0-9-]/gi, '_');
  doc.save(`SIPANGGAR_BAPPERIDA_${safeSlug}_${snapshot?.tahun ?? config.defaultTahun}.pdf`);
}
