import * as XLSX from 'xlsx';
import { OFFICIAL_PROGRAMS } from '../config/appConfig';
import {
  BudgetRecord,
  ColumnMappingConfig,
  ExcelSheetPreview,
  Snapshot,
  SnapshotDiffItem,
  SnapshotDiffSummary,
  ValidationIssue,
} from '../types/budget';
import { buildBudgetRecord, buildCompositeKey, normalizeSumberDana } from './calculationService';

export function colIndexToLetter(colIndex: number): string {
  let temp = colIndex;
  let letter = '';
  while (temp >= 0) {
    letter = String.fromCharCode((temp % 26) + 65) + letter;
    temp = Math.floor(temp / 26) - 1;
  }
  return letter;
}

export function letterToColIndex(letter: string): number {
  const clean = (letter || '').trim().toUpperCase();
  if (!clean || !/^[A-Z]+$/.test(clean)) return -1;
  let result = 0;
  for (let i = 0; i < clean.length; i += 1) {
    result = result * 26 + (clean.charCodeAt(i) - 64);
  }
  return result - 1;
}

export function parseIndonesianNumber(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? Math.round(raw) : 0;
  }
  if (raw === null || raw === undefined) return 0;
  let str = String(raw).trim();
  if (!str || str === '-' || str === '–' || str === '—') return 0;

  let negative = false;
  if (str.startsWith('(') && str.endsWith(')')) {
    negative = true;
    str = str.slice(1, -1).trim();
  }
  if (str.startsWith('-')) {
    negative = true;
    str = str.slice(1).trim();
  }

  str = str.replace(/rp\.?/gi, '').replace(/\s+/g, '');

  const hasComma = str.includes(',');
  const hasDot = str.includes('.');

  if (hasComma && hasDot) {
    const lastComma = str.lastIndexOf(',');
    const lastDot = str.lastIndexOf('.');
    if (lastComma > lastDot) {
      // Indonesian: 1.234.567,89
      str = str.replace(/\./g, '').replace(',', '.');
    } else {
      // US/EN: 1,234,567.89
      str = str.replace(/,/g, '');
    }
  } else if (hasComma) {
    const parts = str.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      str = str.replace(',', '.');
    } else {
      str = str.replace(/,/g, '');
    }
  } else if (hasDot) {
    const parts = str.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      str = str.replace(/\./g, '');
    }
  }

  const parsed = Number(str);
  if (!Number.isFinite(parsed)) return 0;
  return Math.round(negative ? -parsed : parsed);
}

function normalizeCodeSpacing(raw: string): string {
  return raw
    .trim()
    .replace(/[.\-_/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchOfficialProgram(programKodeRaw: string, programNamaRaw: string): {
  programKode: string;
  programNama: string;
} {
  const normCode = normalizeCodeSpacing(programKodeRaw);
  const byCode = OFFICIAL_PROGRAMS.find((p) => p.kode === normCode);
  if (byCode) {
    return { programKode: byCode.kode, programNama: byCode.nama };
  }

  const upperName = (programNamaRaw || '').trim().toUpperCase().replace(/\s+/g, ' ');
  if (upperName) {
    const byExact = OFFICIAL_PROGRAMS.find((p) => p.nama.toUpperCase() === upperName);
    if (byExact) return { programKode: byExact.kode, programNama: byExact.nama };

    if (upperName.includes('PENUNJANG URUSAN PEMERINTAHAN')) {
      return { programKode: OFFICIAL_PROGRAMS[0].kode, programNama: OFFICIAL_PROGRAMS[0].nama };
    }
    if (upperName.includes('PERENCANAAN, PENGENDALIAN DAN EVALUASI')) {
      return { programKode: OFFICIAL_PROGRAMS[1].kode, programNama: OFFICIAL_PROGRAMS[1].nama };
    }
    if (upperName.includes('KOORDINASI DAN SINKRONISASI PERENCANAAN')) {
      return { programKode: OFFICIAL_PROGRAMS[2].kode, programNama: OFFICIAL_PROGRAMS[2].nama };
    }
    if (upperName.includes('PENELITIAN DAN PENGEMBANGAN')) {
      return { programKode: OFFICIAL_PROGRAMS[3].kode, programNama: OFFICIAL_PROGRAMS[3].nama };
    }
  }

  return {
    programKode: normCode || 'LAINNYA',
    programNama: (programNamaRaw || '').trim() || `Program ${normCode || 'Lainnya'}`,
  };
}

function detectHeaderRowIndex(rows: unknown[][]): number {
  const limit = Math.min(rows.length, 30);
  let bestIdx = 0;
  let bestScore = -1;

  const keywords = [
    'kode',
    'rekening',
    'uraian',
    'program',
    'kegiatan',
    'subkegiatan',
    'sub kegiatan',
    'pagu',
    'induk',
    'pergeseran',
    'perubahan',
    'realisasi',
    'spj',
    'sumber',
    'dana',
    'sisa',
  ];

  for (let i = 0; i < limit; i += 1) {
    const row = rows[i] || [];
    let score = 0;
    const joined = row
      .map((cell) => String(cell ?? '').toLowerCase().trim())
      .filter(Boolean);
    if (joined.length < 2) continue;

    for (const cell of joined) {
      for (const kw of keywords) {
        if (cell.includes(kw)) {
          score += 1;
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestScore > 0 ? bestIdx : 0;
}

export function buildHeadersForRow(
  rawRows: unknown[][],
  headerRowIndex: number
): { colIndex: number; colLetter: string; label: string }[] {
  const row = rawRows[headerRowIndex] || [];
  const nextRow = rawRows[headerRowIndex + 1] || [];
  const maxCols = Math.max(row.length, nextRow.length, 14);
  const headers: { colIndex: number; colLetter: string; label: string }[] = [];

  for (let c = 0; c < maxCols; c += 1) {
    const mainVal = String(row[c] ?? '').trim();
    const subVal = String(nextRow[c] ?? '').trim();
    const looksLikeSubHeader =
      subVal &&
      !/^\d/.test(subVal) &&
      !subVal.toLowerCase().startsWith('program') &&
      (mainVal.toLowerCase().includes('pagu') ||
        mainVal.toLowerCase().includes('spj') ||
        mainVal.toLowerCase().includes('realisasi') ||
        !mainVal);

    const combined =
      mainVal && subVal && looksLikeSubHeader && mainVal.toLowerCase() !== subVal.toLowerCase()
        ? `${mainVal} — ${subVal}`
        : mainVal || subVal || `Kolom ${colIndexToLetter(c)}`;

    headers.push({
      colIndex: c,
      colLetter: colIndexToLetter(c),
      label: combined,
    });
  }
  return headers;
}

export function suggestColumnMapping(
  headers: { colIndex: number; colLetter: string; label: string }[],
  headerRowIndex: number
): ColumnMappingConfig {
  const findCol = (matchers: Array<(text: string) => boolean>, fallback = ''): string => {
    for (const m of matchers) {
      const hit = headers.find((h) => m(h.label.toLowerCase()));
      if (hit) return hit.colLetter;
    }
    return fallback;
  };

  return {
    headerRowIndex,
    programNama: findCol([(s) => s === 'program' || (s.includes('program') && !s.includes('kode'))]),
    kegiatanNama: findCol([
      (s) => s === 'kegiatan' || (s.includes('kegiatan') && !s.includes('sub') && !s.includes('kode')),
    ]),
    subkegiatanNama: findCol([
      (s) => s.includes('subkegiatan') || s.includes('sub kegiatan'),
    ]),
    kodeRekening: findCol([
      (s) => s.includes('kode rekening') || s.includes('kode rek'),
      (s) => s === 'kode' || s.startsWith('kode '),
    ]),
    uraian: findCol([
      (s) => s.includes('uraian'),
      (s) => s.includes('nama rekening') || s.includes('rincian'),
    ]),
    sumberDana: findCol([
      (s) => s.includes('sumber dana') || s.includes('sumber'),
    ]),
    paguInduk: findCol([
      (s) => s.includes('induk') || s.includes('murni') || s.includes('awal'),
    ]),
    paguPergeseran: findCol([
      (s) => s.includes('pergeseran') || s.includes('geser'),
    ]),
    paguPerubahan: findCol([
      (s) => s.includes('perubahan') || s.includes('pagu anggaran') || s === 'pagu',
      (s) => s.includes('anggaran') && !s.includes('sisa') && !s.includes('induk'),
    ]),
    spjLsGaji: findCol([(s) => s.includes('ls gaji') || (s.includes('gaji') && s.includes('spj'))]),
    spjLsBarjas: findCol([
      (s) => s.includes('ls barjas') || s.includes('ls barang') || s.includes('barjas'),
    ]),
    spjUpGuTu: findCol([(s) => s.includes('up/gu') || s.includes('up gu') || s.includes('gu/tu')]),
    totalSpj: findCol([
      (s) => s.includes('total spj') || s.includes('jumlah spj') || s.includes('realisasi spj'),
      (s) => s.includes('realisasi') || s === 'spj',
    ]),
    sisaPagu: findCol([(s) => s.includes('sisa')]),
  };
}

export async function inspectExcelFile(file: File): Promise<{
  workbook: XLSX.WorkBook;
  sheetNames: string[];
  previews: Record<string, ExcelSheetPreview>;
}> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const previews: Record<string, ExcelSheetPreview> = {};

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      raw: true,
      defval: '',
    });
    const detectedHeaderRowIndex = detectHeaderRowIndex(rawRows);
    const headers = buildHeadersForRow(rawRows, detectedHeaderRowIndex);
    const suggestedMapping = suggestColumnMapping(headers, detectedHeaderRowIndex);

    previews[sheetName] = {
      sheetName,
      totalRows: rawRows.length,
      rawRows,
      detectedHeaderRowIndex,
      headers,
      suggestedMapping,
    };
  }

  return {
    workbook,
    sheetNames: workbook.SheetNames,
    previews,
  };
}

function classifyCodeLevel(
  codeRaw: string,
  uraianRaw: string
): 'PROGRAM' | 'KEGIATAN' | 'SUBKEGIATAN' | 'REKENING' | 'SUMMARY' | 'UNKNOWN' {
  const upperUraian = uraianRaw.trim().toUpperCase();
  const normCode = normalizeCodeSpacing(codeRaw);

  if (
    upperUraian.startsWith('JUMLAH') ||
    upperUraian.startsWith('TOTAL') ||
    upperUraian.includes('SUB TOTAL') ||
    upperUraian.includes('SUBTOTAL')
  ) {
    return 'SUMMARY';
  }

  if (/^5\s+0\d\s+0\d$/.test(normCode) || upperUraian.startsWith('PROGRAM ')) {
    return 'PROGRAM';
  }
  if (/^5\s+0\d\s+0\d\s+\d\s+0\d$/.test(normCode)) {
    return 'KEGIATAN';
  }
  if (/^5\s+0\d\s+0\d\s+\d\s+0\d\s+\d{2}$/.test(normCode) || upperUraian.startsWith('SUB KEGIATAN')) {
    return 'SUBKEGIATAN';
  }
  if (/^5\s+[12]\s+/.test(normCode)) {
    return 'REKENING';
  }
  if (normCode.split(' ').length >= 5) {
    return 'REKENING';
  }
  return 'UNKNOWN';
}

export function parseSheetToBudgetRecords(params: {
  rawRows: unknown[][];
  mapping: ColumnMappingConfig;
  tahun: number;
}): {
  records: BudgetRecord[];
  issues: ValidationIssue[];
  totalRowsScanned: number;
} {
  const { rawRows, mapping, tahun } = params;
  const issues: ValidationIssue[] = [];
  const records: BudgetRecord[] = [];

  if (!rawRows || rawRows.length === 0) {
    issues.push({
      id: 'err-empty-sheet',
      severity: 'ERROR',
      message: 'Sheet Excel kosong dan tidak memiliki baris data.',
    });
    return { records, issues, totalRowsScanned: 0 };
  }

  const idxKode = letterToColIndex(mapping.kodeRekening);
  const idxUraian = letterToColIndex(mapping.uraian);
  const idxProg = letterToColIndex(mapping.programNama);
  const idxKeg = letterToColIndex(mapping.kegiatanNama);
  const idxSub = letterToColIndex(mapping.subkegiatanNama);
  const idxSumber = letterToColIndex(mapping.sumberDana);
  const idxInduk = letterToColIndex(mapping.paguInduk);
  const idxGeser = letterToColIndex(mapping.paguPergeseran);
  const idxPerubahan = letterToColIndex(mapping.paguPerubahan);
  const idxLsGaji = letterToColIndex(mapping.spjLsGaji);
  const idxLsBarjas = letterToColIndex(mapping.spjLsBarjas);
  const idxUpGuTu = letterToColIndex(mapping.spjUpGuTu);
  const idxTotalSpj = letterToColIndex(mapping.totalSpj);

  if (idxUraian < 0 && idxKode < 0) {
    issues.push({
      id: 'err-missing-mapping',
      severity: 'ERROR',
      message: 'Kolom Kode Rekening atau Uraian wajib dipetakan sebelum memproses data.',
    });
    return { records, issues, totalRowsScanned: 0 };
  }

  const getCell = (row: unknown[], colIdx: number): string =>
    colIdx >= 0 && colIdx < row.length ? String(row[colIdx] ?? '').trim() : '';

  const getNum = (row: unknown[], colIdx: number): number =>
    colIdx >= 0 && colIdx < row.length ? parseIndonesianNumber(row[colIdx]) : 0;

  let currentProgram = matchOfficialProgram('5 01 01', '');
  let currentKegiatanKode = '5 01 01 2 01';
  let currentKegiatanNama = 'Kegiatan Umum SKPD';
  let currentSubKode = '5 01 01 2 01 01';
  let currentSubNama = 'Sub Kegiatan Umum SKPD';

  const keyOccurrences = new Map<string, number>();
  let startRow = mapping.headerRowIndex + 1;

  // Skip optional 1-row sub-header (e.g., "Induk | Pergeseran | Perubahan")
  if (startRow < rawRows.length) {
    const candidate = rawRows[startRow] || [];
    const candidateText = candidate.map((c) => String(c ?? '').toLowerCase()).join(' ');
    if (
      (candidateText.includes('induk') ||
        candidateText.includes('perubahan') ||
        candidateText.includes('ls gaji') ||
        candidateText.includes('barjas')) &&
      !candidateText.match(/5\s*[012]\s*\d/)
    ) {
      startRow += 1;
    }
  }

  let totalRowsScanned = 0;

  for (let r = startRow; r < rawRows.length; r += 1) {
    const row = rawRows[r] || [];
    const nonEmptyCount = row.filter((c) => String(c ?? '').trim() !== '').length;
    if (nonEmptyCount === 0) continue;

    totalRowsScanned += 1;
    const rawKode = getCell(row, idxKode);
    const rawUraian = getCell(row, idxUraian);
    const rawProgCol = getCell(row, idxProg);
    const rawKegCol = getCell(row, idxKeg);
    const rawSubCol = getCell(row, idxSub);

    const level = classifyCodeLevel(rawKode, rawUraian);

    if (level === 'SUMMARY') {
      continue;
    }

    if (level === 'PROGRAM') {
      currentProgram = matchOfficialProgram(rawKode, rawUraian || rawProgCol);
      continue;
    }

    if (level === 'KEGIATAN') {
      const normKeg = normalizeCodeSpacing(rawKode);
      const inferredProgCode = normKeg.split(' ').slice(0, 3).join(' ');
      if (inferredProgCode) {
        currentProgram = matchOfficialProgram(inferredProgCode, rawProgCol);
      }
      currentKegiatanKode = normKeg;
      currentKegiatanNama = rawUraian || rawKegCol || `Kegiatan ${normKeg}`;
      continue;
    }

    if (level === 'SUBKEGIATAN') {
      const normSub = normalizeCodeSpacing(rawKode);
      const parts = normSub.split(' ');
      if (parts.length >= 3) {
        currentProgram = matchOfficialProgram(parts.slice(0, 3).join(' '), rawProgCol);
      }
      if (parts.length >= 5) {
        currentKegiatanKode = parts.slice(0, 5).join(' ');
      }
      currentSubKode = normSub;
      currentSubNama = rawUraian || rawSubCol || `Subkegiatan ${normSub}`;
      continue;
    }

    // Check if flat-table columns exist for Program / Kegiatan / Subkegiatan
    if (rawProgCol) {
      const codeMatch = rawProgCol.match(/(5[\s.]0\d[\s.]0\d)/);
      currentProgram = matchOfficialProgram(codeMatch ? codeMatch[1] : '', rawProgCol);
    }
    if (rawKegCol) {
      const codeMatch = rawKegCol.match(/(5[\s.]0\d[\s.]0\d[\s.]\d[\s.]0\d)/);
      currentKegiatanKode = codeMatch
        ? normalizeCodeSpacing(codeMatch[1])
        : `${currentProgram.programKode} 2 00`;
      currentKegiatanNama = rawKegCol.replace(/^(5[\s.]0\d[\s.]0\d[\s.]\d[\s.]0\d)\s*[-–:]?\s*/, '').trim() || rawKegCol;
    }
    if (rawSubCol) {
      const codeMatch = rawSubCol.match(/(5[\s.]0\d[\s.]0\d[\s.]\d[\s.]0\d[\s.]\d{2})/);
      currentSubKode = codeMatch
        ? normalizeCodeSpacing(codeMatch[1])
        : `${currentKegiatanKode} 00`;
      currentSubNama = rawSubCol.replace(/^(5[\s.]0\d[\s.]0\d[\s.]\d[\s.]0\d[\s.]\d{2})\s*[-–:]?\s*/, '').trim() || rawSubCol;
    }

    const normRek = normalizeCodeSpacing(rawKode);
    const paguInduk = getNum(row, idxInduk);
    const paguPergeseran = getNum(row, idxGeser);
    const paguPerubahanRaw = getNum(row, idxPerubahan);
    const paguPerubahan =
      idxPerubahan >= 0 ? paguPerubahanRaw : paguPergeseran || paguInduk;

    const spjLsGaji = getNum(row, idxLsGaji);
    const spjLsBarjas = getNum(row, idxLsBarjas);
    const spjUpGuTu = getNum(row, idxUpGuTu);
    const totalSpjRaw = getNum(row, idxTotalSpj);
    const totalSpj =
      idxTotalSpj >= 0 ? totalSpjRaw : spjLsGaji + spjLsBarjas + spjUpGuTu;

    // Skip decorative or completely empty non-rekening rows
    const looksLikeLeaf =
      level === 'REKENING' ||
      (normRek.length >= 6 && /\d/.test(normRek)) ||
      (rawUraian && (paguPerubahan !== 0 || paguInduk !== 0 || totalSpj !== 0));

    if (!looksLikeLeaf) {
      continue;
    }

    if (!rawUraian && !normRek) {
      continue;
    }

    if (paguPerubahan < 0 || totalSpj < 0) {
      issues.push({
        id: `warn-neg-${r}`,
        severity: 'WARNING',
        rowNumber: r + 1,
        kodeRekening: normRek,
        uraian: rawUraian,
        message: 'Nilai pagu atau realisasi negatif ditemukan pada baris ini.',
      });
    }

    const sumberDana = normalizeSumberDana(getCell(row, idxSumber));
    const baseKey = buildCompositeKey({
      tahun,
      programKode: currentProgram.programKode,
      kegiatanKode: currentKegiatanKode,
      subkegiatanKode: currentSubKode,
      kodeRekening: normRek || `ROW-${r + 1}`,
      sumberDana,
    });

    const count = (keyOccurrences.get(baseKey) || 0) + 1;
    keyOccurrences.set(baseKey, count);

    const compositeKey = count > 1 ? `${baseKey}::item-${count}` : baseKey;
    const warningsInput: string[] = [];
    if (count > 1) {
      warningsInput.push(
        `Kombinasi kode rekening & sumber dana identik muncul ke-${count}; didisambiguasi otomatis.`
      );
    }

    const record = buildBudgetRecord({
      compositeKey,
      tahun,
      programKode: currentProgram.programKode,
      programNama: currentProgram.programNama,
      kegiatanKode: currentKegiatanKode,
      kegiatanNama: currentKegiatanNama,
      subkegiatanKode: currentSubKode,
      subkegiatanNama: currentSubNama,
      kodeRekening: normRek || '-',
      uraian: rawUraian || '(Tanpa Uraian)',
      sumberDana,
      paguInduk,
      paguPergeseran,
      paguPerubahan,
      spjLsGaji: idxLsGaji >= 0 ? spjLsGaji : normRek.startsWith('5 1 01') ? totalSpj : 0,
      spjLsBarjas: idxLsBarjas >= 0 ? spjLsBarjas : !normRek.startsWith('5 1 01') ? totalSpj : 0,
      spjUpGuTu,
      totalRealisasiInput: totalSpj,
      warningsInput,
    });

    record.warnings.forEach((msg, wIdx) => {
      issues.push({
        id: `warn-rec-${r}-${wIdx}`,
        severity: 'WARNING',
        rowNumber: r + 1,
        kodeRekening: record.kodeRekening,
        uraian: record.uraian,
        message: msg,
      });
    });

    records.push(record);
  }

  if (records.length === 0) {
    issues.push({
      id: 'err-no-records',
      severity: 'ERROR',
      message:
        'Tidak ada baris rekening belanja yang valid terdeteksi. Periksa pilihan baris header dan pemetaan kolom.',
    });
  }

  return { records, issues, totalRowsScanned };
}

export function computeSnapshotDiff(
  previousSnapshot: Snapshot | null,
  newRecords: BudgetRecord[]
): SnapshotDiffSummary {
  const prevMap = new Map<string, BudgetRecord>();
  (previousSnapshot?.records ?? []).forEach((rec) => {
    prevMap.set(rec.compositeKey, rec);
  });

  const items: SnapshotDiffItem[] = [];
  let baru = 0;
  let berubah = 0;
  let tidakBerubah = 0;
  let tidakDitemukan = 0;

  const matchedKeys = new Set<string>();

  for (const nextRec of newRecords) {
    const oldRec = prevMap.get(nextRec.compositeKey);
    if (!oldRec) {
      baru += 1;
      items.push({
        compositeKey: nextRec.compositeKey,
        kodeRekening: nextRec.kodeRekening,
        uraian: nextRec.uraian,
        subkegiatanNama: nextRec.subkegiatanNama,
        sumberDana: nextRec.sumberDana,
        statusDiff: 'BARU',
        paguLama: 0,
        paguBaru: nextRec.paguPerubahan,
        realisasiLama: 0,
        realisasiBaru: nextRec.totalRealisasi,
      });
    } else {
      matchedKeys.add(nextRec.compositeKey);
      const changed =
        oldRec.paguPerubahan !== nextRec.paguPerubahan ||
        oldRec.totalRealisasi !== nextRec.totalRealisasi;
      if (changed) {
        berubah += 1;
      } else {
        tidakBerubah += 1;
      }
      items.push({
        compositeKey: nextRec.compositeKey,
        kodeRekening: nextRec.kodeRekening,
        uraian: nextRec.uraian,
        subkegiatanNama: nextRec.subkegiatanNama,
        sumberDana: nextRec.sumberDana,
        statusDiff: changed ? 'BERUBAH' : 'TIDAK_BERUBAH',
        paguLama: oldRec.paguPerubahan,
        paguBaru: nextRec.paguPerubahan,
        realisasiLama: oldRec.totalRealisasi,
        realisasiBaru: nextRec.totalRealisasi,
      });
    }
  }

  for (const oldRec of previousSnapshot?.records ?? []) {
    if (!matchedKeys.has(oldRec.compositeKey)) {
      tidakDitemukan += 1;
      items.push({
        compositeKey: oldRec.compositeKey,
        kodeRekening: oldRec.kodeRekening,
        uraian: oldRec.uraian,
        subkegiatanNama: oldRec.subkegiatanNama,
        sumberDana: oldRec.sumberDana,
        statusDiff: 'TIDAK_DITEMUKAN',
        paguLama: oldRec.paguPerubahan,
        paguBaru: 0,
        realisasiLama: oldRec.totalRealisasi,
        realisasiBaru: 0,
      });
    }
  }

  const prevPagu = previousSnapshot?.totalPagu ?? 0;
  const prevReal = previousSnapshot?.totalRealisasi ?? 0;
  const newPagu = newRecords.reduce((acc, r) => acc + r.paguPerubahan, 0);
  const newReal = newRecords.reduce((acc, r) => acc + r.totalRealisasi, 0);

  return {
    items,
    baru,
    berubah,
    tidakBerubah,
    tidakDitemukan,
    deltaPagu: newPagu - prevPagu,
    deltaRealisasi: newReal - prevReal,
  };
}

export function exportBudgetRecordsToExcel(
  records: BudgetRecord[],
  fileName: string,
  sheetName = 'SIPANGGAR_DATA'
): void {
  const rows = records.map((r, idx) => ({
    No: idx + 1,
    Tahun: r.tahun,
    'Kode Program': r.programKode,
    'Nama Program': r.programNama,
    'Kode Kegiatan': r.kegiatanKode,
    'Nama Kegiatan': r.kegiatanNama,
    'Kode Subkegiatan': r.subkegiatanKode,
    'Nama Subkegiatan': r.subkegiatanNama,
    'Kode Rekening': r.kodeRekening,
    'Uraian Belanja': r.uraian,
    'Sumber Dana': r.sumberDana,
    'Pagu Induk (Rp)': r.paguInduk,
    'Pagu Pergeseran (Rp)': r.paguPergeseran,
    'Pagu Perubahan (Rp)': r.paguPerubahan,
    'SPJ LS Gaji (Rp)': r.spjLsGaji,
    'SPJ LS Barjas (Rp)': r.spjLsBarjas,
    'SPJ UP/GU/TU (Rp)': r.spjUpGuTu,
    'Total Realisasi SPJ (Rp)': r.totalRealisasi,
    'Sisa Anggaran (Rp)': r.sisaAnggaran,
    'Persentase Realisasi (%)': Number(r.persentaseRealisasi.toFixed(2)),
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}

export function downloadImportTemplate(): void {
  const templateRows = [
    {
      Program: `${OFFICIAL_PROGRAMS[0].kode} - ${OFFICIAL_PROGRAMS[0].nama}`,
      Kegiatan: '5 01 01 2 01 - Perencanaan, Penganggaran, dan Evaluasi Kinerja Perangkat Daerah',
      Subkegiatan: '5 01 01 2 01 01 - Penyusunan Dokumen Perencanaan Perangkat Daerah',
      'Kode Rekening': '5 1 02 01 01 0024',
      Uraian: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor',
      'Sumber Dana': 'DAU',
      'Pagu Induk': 5000000,
      'Pagu Pergeseran': 5000000,
      'Pagu Perubahan': 5500000,
      'SPJ LS Gaji': 0,
      'SPJ LS Barjas': 4200000,
      'SPJ UP/GU/TU': 0,
      'Total SPJ': 4200000,
    },
    {
      Program: `${OFFICIAL_PROGRAMS[1].kode} - ${OFFICIAL_PROGRAMS[1].nama}`,
      Kegiatan: '5 01 02 2 01 - Penyusunan Perencanaan dan Pendanaan',
      Subkegiatan: '5 01 02 2 01 03 - Pelaksanaan Musrenbang Kabupaten/Kota',
      'Kode Rekening': '5 1 02 01 01 0052',
      Uraian: 'Belanja Makanan dan Minuman Rapat',
      'Sumber Dana': 'DBH',
      'Pagu Induk': 15000000,
      'Pagu Pergeseran': 15000000,
      'Pagu Perubahan': 15000000,
      'SPJ LS Gaji': 0,
      'SPJ LS Barjas': 12500000,
      'SPJ UP/GU/TU': 0,
      'Total SPJ': 12500000,
    },
    {
      Program: `${OFFICIAL_PROGRAMS[2].kode} - ${OFFICIAL_PROGRAMS[2].nama}`,
      Kegiatan: '5 01 03 2 01 - Koordinasi Perencanaan Bidang Pemerintahan dan Pembangunan Manusia',
      Subkegiatan: '5 01 03 2 01 01 - Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Pemerintahan',
      'Kode Rekening': '5 1 02 04 01 0001',
      Uraian: 'Belanja Perjalanan Dinas Biasa',
      'Sumber Dana': 'DBH',
      'Pagu Induk': 12000000,
      'Pagu Pergeseran': 12000000,
      'Pagu Perubahan': 10000000,
      'SPJ LS Gaji': 0,
      'SPJ LS Barjas': 7500000,
      'SPJ UP/GU/TU': 0,
      'Total SPJ': 7500000,
    },
    {
      Program: `${OFFICIAL_PROGRAMS[3].kode} - ${OFFICIAL_PROGRAMS[3].nama}`,
      Kegiatan: '5 05 02 2 03 - Pengembangan Inovasi dan Teknologi',
      Subkegiatan: '5 05 02 2 03 04 - Penelitian dan Pengembangan Pertanian, Perkebunan dan Pangan',
      'Kode Rekening': '5 1 02 02 01 0071',
      Uraian: 'Belanja Lembur',
      'Sumber Dana': 'DBH',
      'Pagu Induk': 21610415,
      'Pagu Pergeseran': 21610415,
      'Pagu Perubahan': 21610415,
      'SPJ LS Gaji': 0,
      'SPJ LS Barjas': 8424000,
      'SPJ UP/GU/TU': 0,
      'Total SPJ': 8424000,
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(templateRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'TEMPLATE_SIPANGGAR');
  XLSX.writeFile(workbook, 'Template_Kertas_Kerja_SIPANGGAR_BAPPERIDA.xlsx');
}
