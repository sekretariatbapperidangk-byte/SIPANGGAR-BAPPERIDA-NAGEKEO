import { OFFICIAL_PROGRAMS } from '../config/appConfig';
import {
  BudgetRecord,
  DashboardSummary,
  FasePagu,
  KegiatanSummary,
  PeriodMode,
  ProgramSummary,
  QuarterlyPoint,
  Snapshot,
  SubkegiatanStatus,
  SubkegiatanSummary,
  SumberDanaSummary,
  ThresholdConfig,
  ValidationIssue,
} from '../types/budget';

export function formatRupiah(value: number, withDecimals = false): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: withDecimals ? 2 : 0,
    maximumFractionDigits: withDecimals ? 2 : 0,
  }).format(safe);
}

export function formatCompactRupiah(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toLocaleString('id-ID', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toLocaleString('id-ID', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} Jt`;
  }
  return formatRupiah(value);
}

export function formatPercent(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toLocaleString('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;
}

export function normalizeSumberDana(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed === '-') return 'Belum Ditentukan';
  const upper = trimmed.toUpperCase();
  if (upper === 'DAU') return 'DAU';
  if (upper === 'DBH') return 'DBH';
  if (upper === 'PD') return 'PD';
  if (upper.includes('PAJAK DAERAH')) return 'Pajak Daerah';
  if (upper.includes('PGHEMTAN') || upper.includes('PNGHMATAN') || upper.includes('PENGHEMATAN')) {
    return 'Pghemtan Blanja';
  }
  return trimmed;
}

export function buildCompositeKey(parts: {
  tahun: number;
  programKode: string;
  kegiatanKode: string;
  subkegiatanKode: string;
  kodeRekening: string;
  sumberDana: string;
  disambiguator?: string;
}): string {
  const base = [
    String(parts.tahun),
    parts.programKode.trim(),
    parts.kegiatanKode.trim(),
    parts.subkegiatanKode.trim(),
    parts.kodeRekening.trim(),
    normalizeSumberDana(parts.sumberDana),
  ].join('::');
  return parts.disambiguator ? `${base}::${parts.disambiguator}` : base;
}

export function classifySubkegiatanStatus(
  persentase: number,
  thresholds: ThresholdConfig
): SubkegiatanStatus {
  if (persentase <= 0.0001) return 'BELUM_TEREALISASI';
  if (persentase < thresholds.rendahMaxPercent) return 'RENDAH';
  return 'BAIK';
}

export function buildBudgetRecord(
  input: Omit<
    BudgetRecord,
    'totalRealisasi' | 'sisaAnggaran' | 'persentaseRealisasi' | 'warnings'
  > & { totalRealisasiInput?: number; warningsInput?: string[] }
): BudgetRecord {
  const paguPerubahan = Number.isFinite(input.paguPerubahan) ? input.paguPerubahan : 0;
  const componentSum =
    (input.spjLsGaji || 0) + (input.spjLsBarjas || 0) + (input.spjUpGuTu || 0);
  const totalRealisasi =
    input.totalRealisasiInput !== undefined ? input.totalRealisasiInput : componentSum;

  const sisaAnggaran = paguPerubahan - totalRealisasi;
  const persentaseRealisasi =
    paguPerubahan > 0 ? (totalRealisasi / paguPerubahan) * 100 : 0;

  const warnings: string[] = [...(input.warningsInput || [])];
  if (paguPerubahan === 0 && totalRealisasi > 0) {
    warnings.push('Pagu anggaran bernilai Rp 0 namun terdapat realisasi SPJ.');
  }
  if (totalRealisasi > paguPerubahan && paguPerubahan > 0) {
    warnings.push('Realisasi SPJ melebihi pagu anggaran perubahan.');
  }
  if (
    input.totalRealisasiInput !== undefined &&
    componentSum > 0 &&
    Math.abs(componentSum - input.totalRealisasiInput) > 1
  ) {
    warnings.push(
      `Selisih komponen SPJ (${formatRupiah(componentSum)}) dengan Total SPJ (${formatRupiah(
        input.totalRealisasiInput
      )}).`
    );
  }

  return {
    compositeKey: input.compositeKey,
    tahun: input.tahun,
    programKode: input.programKode,
    programNama: input.programNama,
    kegiatanKode: input.kegiatanKode,
    kegiatanNama: input.kegiatanNama,
    subkegiatanKode: input.subkegiatanKode,
    subkegiatanNama: input.subkegiatanNama,
    kodeRekening: input.kodeRekening,
    uraian: input.uraian,
    sumberDana: normalizeSumberDana(input.sumberDana),
    paguInduk: input.paguInduk || 0,
    paguPergeseran: input.paguPergeseran || 0,
    paguPerubahan,
    spjLsGaji: input.spjLsGaji || 0,
    spjLsBarjas: input.spjLsBarjas || 0,
    spjUpGuTu: input.spjUpGuTu || 0,
    totalRealisasi,
    sisaAnggaran,
    persentaseRealisasi,
    warnings,
  };
}

export function calculateQuarterlyBreakdown(
  snapshotsForYear: Snapshot[],
  activeSnapshot: Snapshot | null,
  totalPagu: number
): {
  points: QuarterlyPoint[];
  isHistoryComplete: boolean;
  message: string;
} {
  const quarters: Array<{
    triwulan: 'TW1' | 'TW2' | 'TW3' | 'TW4';
    label: string;
    rentangBulan: string;
    months: number[];
  }> = [
    { triwulan: 'TW1', label: 'Triwulan I', rentangBulan: 'Januari–Maret', months: [1, 2, 3] },
    { triwulan: 'TW2', label: 'Triwulan II', rentangBulan: 'April–Juni', months: [4, 5, 6] },
    { triwulan: 'TW3', label: 'Triwulan III', rentangBulan: 'Juli–September', months: [7, 8, 9] },
    { triwulan: 'TW4', label: 'Triwulan IV', rentangBulan: 'Oktober–Desember', months: [10, 11, 12] },
  ];

  const targetPerQuarter = totalPagu / 4;
  const incrementalSnapshots = snapshotsForYear.filter((s) => !s.isCumulative);
  const cumulativeByQuarter = new Map<'TW1' | 'TW2' | 'TW3' | 'TW4', Snapshot>();

  snapshotsForYear
    .filter((s) => s.isCumulative && s.triwulan)
    .forEach((s) => {
      if (s.triwulan) {
        const prev = cumulativeByQuarter.get(s.triwulan);
        if (!prev || s.uploadedAt > prev.uploadedAt) {
          cumulativeByQuarter.set(s.triwulan, s);
        }
      }
    });

  if (incrementalSnapshots.length > 0) {
    let runningKumulatif = 0;
    let coveredCount = 0;

    const points: QuarterlyPoint[] = quarters.map((q) => {
      const matching = incrementalSnapshots.filter(
        (s) =>
          s.triwulan === q.triwulan ||
          (s.bulanSnapshot !== undefined && q.months.includes(s.bulanSnapshot))
      );

      if (matching.length === 0) {
        return {
          triwulan: q.triwulan,
          label: q.label,
          rentangBulan: q.rentangBulan,
          paguTargetTriwulan: targetPerQuarter,
          realisasiTriwulan: null,
          realisasiKumulatif: null,
          persentaseTriwulan: null,
          sumberData: 'BELUM_LENGKAP',
          catatan: 'Belum ada unggahan data bulan berjalan untuk triwulan ini.',
        };
      }

      coveredCount += 1;
      const realisasiTriwulan = matching.reduce((acc, s) => acc + s.totalRealisasi, 0);
      runningKumulatif += realisasiTriwulan;

      return {
        triwulan: q.triwulan,
        label: q.label,
        rentangBulan: q.rentangBulan,
        paguTargetTriwulan: targetPerQuarter,
        realisasiTriwulan,
        realisasiKumulatif: runningKumulatif,
        persentaseTriwulan: totalPagu > 0 ? (realisasiTriwulan / totalPagu) * 100 : 0,
        sumberData: 'HISTORIS_BULANAN',
        catatan: `Dihitung dari ${matching.length} snapshot bulan berjalan tervalidasi.`,
      };
    });

    return {
      points,
      isHistoryComplete: coveredCount === 4,
      message:
        coveredCount === 4
          ? 'Data realisasi Triwulan I–IV lengkap dari snapshot bulan berjalan.'
          : `Data historis bulanan tersedia untuk ${coveredCount} dari 4 triwulan.`,
    };
  }

  if (cumulativeByQuarter.size >= 2) {
    let previousCumulative = 0;
    let coveredCount = 0;

    const points: QuarterlyPoint[] = quarters.map((q) => {
      const snap = cumulativeByQuarter.get(q.triwulan);
      if (!snap) {
        return {
          triwulan: q.triwulan,
          label: q.label,
          rentangBulan: q.rentangBulan,
          paguTargetTriwulan: targetPerQuarter,
          realisasiTriwulan: null,
          realisasiKumulatif: null,
          persentaseTriwulan: null,
          sumberData: 'BELUM_LENGKAP',
          catatan: 'Snapshot kumulatif triwulan ini belum diunggah.',
        };
      }

      coveredCount += 1;
      const delta = Math.max(0, snap.totalRealisasi - previousCumulative);
      previousCumulative = snap.totalRealisasi;

      return {
        triwulan: q.triwulan,
        label: q.label,
        rentangBulan: q.rentangBulan,
        paguTargetTriwulan: targetPerQuarter,
        realisasiTriwulan: delta,
        realisasiKumulatif: snap.totalRealisasi,
        persentaseTriwulan: totalPagu > 0 ? (delta / totalPagu) * 100 : 0,
        sumberData: 'HISTORIS_BULANAN',
        catatan: 'Dihitung dari selisih nilai kumulatif antarperiode yang telah dikonfirmasi.',
      };
    });

    return {
      points,
      isHistoryComplete: coveredCount === 4,
      message:
        coveredCount === 4
          ? 'Realisasi triwulanan dihitung dari selisih kumulatif Triwulan I–IV tanpa penghitungan ganda.'
          : `Baru tersedia ${coveredCount} snapshot kumulatif triwulanan; triwulan lainnya menunggu unggahan berkala.`,
    };
  }

  const kumulatifTotal = activeSnapshot ? activeSnapshot.totalRealisasi : 0;
  const points: QuarterlyPoint[] = quarters.map((q) => ({
    triwulan: q.triwulan,
    label: q.label,
    rentangBulan: q.rentangBulan,
    paguTargetTriwulan: targetPerQuarter,
    realisasiTriwulan: null,
    realisasiKumulatif:
      q.triwulan === 'TW4' && activeSnapshot?.isCumulative ? kumulatifTotal : null,
    persentaseTriwulan: null,
    sumberData: 'BELUM_LENGKAP',
    catatan:
      'Data snapshot historis per bulan/triwulan belum lengkap; hanya tersedia posisi kumulatif.',
  }));

  return {
    points,
    isHistoryComplete: false,
    message:
      'Data historis bulanan/triwulanan belum lengkap. Saat ini hanya tersedia snapshot kumulatif tunggal sehingga rincian realisasi per triwulan tidak dijumlahkan untuk mencegah penghitungan ganda.',
  };
}

export interface DashboardFilterOptions {
  programKode?: string;
  sumberDana?: string;
  periodMode?: PeriodMode;
  fasePagu?: FasePagu;
}

function getPaguByFase(rec: BudgetRecord, fase: FasePagu = 'PERUBAHAN'): number {
  if (fase === 'INDUK') return rec.paguInduk;
  if (fase === 'PERGESERAN') return rec.paguPergeseran;
  return rec.paguPerubahan;
}

export function aggregateDashboardData(
  activeSnapshot: Snapshot | null,
  allSnapshotsForYear: Snapshot[],
  thresholds: ThresholdConfig,
  filters: DashboardFilterOptions = {}
): DashboardSummary {
  const fasePagu: FasePagu = filters.fasePagu ?? 'PERUBAHAN';
  const allRecords = activeSnapshot?.records ?? [];
  const filteredRecords = allRecords.filter((rec) => {
    if (filters.programKode && filters.programKode !== 'ALL' && rec.programKode !== filters.programKode) {
      return false;
    }
    if (filters.sumberDana && filters.sumberDana !== 'ALL' && rec.sumberDana !== filters.sumberDana) {
      return false;
    }
    return true;
  });

  const subMap = new Map<string, SubkegiatanSummary>();
  for (const rec of filteredRecords) {
    const subKey = `${rec.programKode}::${rec.kegiatanKode}::${rec.subkegiatanKode}`;
    let existing = subMap.get(subKey);
    if (!existing) {
      existing = {
        key: subKey,
        programKode: rec.programKode,
        programNama: rec.programNama,
        kegiatanKode: rec.kegiatanKode,
        kegiatanNama: rec.kegiatanNama,
        subkegiatanKode: rec.subkegiatanKode,
        subkegiatanNama: rec.subkegiatanNama,
        paguInduk: 0,
        paguPergeseran: 0,
        paguAnggaran: 0,
        totalRealisasi: 0,
        sisaAnggaran: 0,
        persentaseRealisasi: 0,
        status: 'BELUM_TEREALISASI',
        jumlahRekening: 0,
        sumberDanaList: [],
        records: [],
      };
      subMap.set(subKey, existing);
    }
    existing.paguInduk += rec.paguInduk;
    existing.paguPergeseran += rec.paguPergeseran;
    existing.paguAnggaran += getPaguByFase(rec, fasePagu);
    existing.totalRealisasi += rec.totalRealisasi;
    existing.jumlahRekening += 1;
    if (!existing.sumberDanaList.includes(rec.sumberDana)) {
      existing.sumberDanaList.push(rec.sumberDana);
    }
    existing.records.push(rec);
  }

  const subkegiatanList: SubkegiatanSummary[] = Array.from(subMap.values())
    .map((sub) => {
      const sisaAnggaran = sub.paguAnggaran - sub.totalRealisasi;
      const persentaseRealisasi =
        sub.paguAnggaran > 0 ? (sub.totalRealisasi / sub.paguAnggaran) * 100 : 0;
      const status = classifySubkegiatanStatus(persentaseRealisasi, thresholds);
      return { ...sub, sisaAnggaran, persentaseRealisasi, status };
    })
    .sort((a, b) => a.subkegiatanKode.localeCompare(b.subkegiatanKode));

  const kegMap = new Map<string, KegiatanSummary>();
  for (const sub of subkegiatanList) {
    const kegKey = `${sub.programKode}::${sub.kegiatanKode}`;
    let existing = kegMap.get(kegKey);
    if (!existing) {
      existing = {
        key: kegKey,
        programKode: sub.programKode,
        programNama: sub.programNama,
        kegiatanKode: sub.kegiatanKode,
        kegiatanNama: sub.kegiatanNama,
        paguInduk: 0,
        paguPergeseran: 0,
        paguAnggaran: 0,
        totalRealisasi: 0,
        sisaAnggaran: 0,
        persentaseRealisasi: 0,
        subkegiatanCount: 0,
        subkegiatanList: [],
      };
      kegMap.set(kegKey, existing);
    }
    existing.paguInduk += sub.paguInduk;
    existing.paguPergeseran += sub.paguPergeseran;
    existing.paguAnggaran += sub.paguAnggaran;
    existing.totalRealisasi += sub.totalRealisasi;
    existing.subkegiatanCount += 1;
    existing.subkegiatanList.push(sub);
  }

  const kegiatanList: KegiatanSummary[] = Array.from(kegMap.values())
    .map((keg) => ({
      ...keg,
      sisaAnggaran: keg.paguAnggaran - keg.totalRealisasi,
      persentaseRealisasi:
        keg.paguAnggaran > 0 ? (keg.totalRealisasi / keg.paguAnggaran) * 100 : 0,
    }))
    .sort((a, b) => a.kegiatanKode.localeCompare(b.kegiatanKode));

  const progMap = new Map<string, ProgramSummary>();
  for (const official of OFFICIAL_PROGRAMS) {
    if (!filters.programKode || filters.programKode === 'ALL' || filters.programKode === official.kode) {
      progMap.set(official.kode, {
        programKode: official.kode,
        programNama: official.nama,
        paguInduk: 0,
        paguPergeseran: 0,
        paguAnggaran: 0,
        totalRealisasi: 0,
        sisaAnggaran: 0,
        persentaseRealisasi: 0,
        kegiatanCount: 0,
        subkegiatanCount: 0,
        rekeningCount: 0,
      });
    }
  }

  for (const keg of kegiatanList) {
    let prog = progMap.get(keg.programKode);
    if (!prog) {
      prog = {
        programKode: keg.programKode,
        programNama: keg.programNama,
        paguInduk: 0,
        paguPergeseran: 0,
        paguAnggaran: 0,
        totalRealisasi: 0,
        sisaAnggaran: 0,
        persentaseRealisasi: 0,
        kegiatanCount: 0,
        subkegiatanCount: 0,
        rekeningCount: 0,
      };
      progMap.set(keg.programKode, prog);
    }
    prog.paguInduk += keg.paguInduk;
    prog.paguPergeseran += keg.paguPergeseran;
    prog.paguAnggaran += keg.paguAnggaran;
    prog.totalRealisasi += keg.totalRealisasi;
    prog.kegiatanCount += 1;
    prog.subkegiatanCount += keg.subkegiatanCount;
    prog.rekeningCount += keg.subkegiatanList.reduce((acc, s) => acc + s.jumlahRekening, 0);
  }

  const programs: ProgramSummary[] = Array.from(progMap.values()).map((prog) => ({
    ...prog,
    sisaAnggaran: prog.paguAnggaran - prog.totalRealisasi,
    persentaseRealisasi:
      prog.paguAnggaran > 0 ? (prog.totalRealisasi / prog.paguAnggaran) * 100 : 0,
  }));

  const sdMap = new Map<string, SumberDanaSummary>();
  for (const rec of filteredRecords) {
    const key = rec.sumberDana || 'Belum Ditentukan';
    let sd = sdMap.get(key);
    if (!sd) {
      sd = {
        sumberDana: key,
        paguAnggaran: 0,
        totalRealisasi: 0,
        sisaAnggaran: 0,
        persentaseRealisasi: 0,
        jumlahRekening: 0,
      };
      sdMap.set(key, sd);
    }
    sd.paguAnggaran += getPaguByFase(rec, fasePagu);
    sd.totalRealisasi += rec.totalRealisasi;
    sd.jumlahRekening += 1;
  }

  const sumberDana: SumberDanaSummary[] = Array.from(sdMap.values())
    .map((sd) => ({
      ...sd,
      sisaAnggaran: sd.paguAnggaran - sd.totalRealisasi,
      persentaseRealisasi:
        sd.paguAnggaran > 0 ? (sd.totalRealisasi / sd.paguAnggaran) * 100 : 0,
    }))
    .sort((a, b) => b.paguAnggaran - a.paguAnggaran);

  const totalPaguInduk = filteredRecords.reduce((acc, r) => acc + r.paguInduk, 0);
  const totalPaguPergeseran = filteredRecords.reduce((acc, r) => acc + r.paguPergeseran, 0);
  const totalPagu = filteredRecords.reduce((acc, r) => acc + getPaguByFase(r, fasePagu), 0);
  const totalRealisasi = filteredRecords.reduce((acc, r) => acc + r.totalRealisasi, 0);
  const totalSisa = totalPagu - totalRealisasi;
  const persentaseRealisasi = totalPagu > 0 ? (totalRealisasi / totalPagu) * 100 : 0;

  const belumTerealisasi = subkegiatanList.filter((s) => s.status === 'BELUM_TEREALISASI').length;
  const rendah = subkegiatanList.filter((s) => s.status === 'RENDAH').length;
  const baik = subkegiatanList.filter((s) => s.status === 'BAIK').length;

  const validationWarnings: ValidationIssue[] = [];
  filteredRecords.forEach((rec, idx) => {
    rec.warnings.forEach((msg, wIdx) => {
      validationWarnings.push({
        id: `warn-${idx}-${wIdx}`,
        severity: 'WARNING',
        kodeRekening: rec.kodeRekening,
        uraian: rec.uraian,
        message: msg,
      });
    });
  });

  const quarterly = calculateQuarterlyBreakdown(allSnapshotsForYear, activeSnapshot, totalPagu);

  return {
    totalPaguInduk,
    totalPaguPergeseran,
    totalPagu,
    totalRealisasi,
    totalSisa,
    persentaseRealisasi,
    totalPrograms:
      programs.filter((p) => p.paguAnggaran > 0 || p.rekeningCount > 0).length || programs.length,
    totalKegiatan: kegiatanList.length,
    totalSubkegiatan: subkegiatanList.length,
    totalRekening: filteredRecords.length,
    statusCounts: {
      belumTerealisasi,
      rendah,
      baik,
      total: subkegiatanList.length,
    },
    programs,
    kegiatan: kegiatanList,
    subkegiatan: subkegiatanList,
    sumberDana,
    quarterly,
    validationWarnings,
  };
}
