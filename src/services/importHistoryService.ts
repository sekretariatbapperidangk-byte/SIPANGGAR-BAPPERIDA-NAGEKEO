import { REFERENCE_LPJ_SNAPSHOT } from '../data/referenceLpjData';
import { ImportHistoryEntry } from '../types/budget';

const HISTORY_STORAGE_KEY = 'sipanggar_import_history_v1';

const SEED_HISTORY_ENTRY: ImportHistoryEntry = {
  id: 'hist-lpj-2026-ref',
  snapshotId: REFERENCE_LPJ_SNAPSHOT.id,
  tahun: REFERENCE_LPJ_SNAPSHOT.tahun,
  periodeLabel: REFERENCE_LPJ_SNAPSHOT.periodeLabel,
  fileName: REFERENCE_LPJ_SNAPSHOT.fileName,
  sheetName: REFERENCE_LPJ_SNAPSHOT.sheetName,
  uploadedAt: REFERENCE_LPJ_SNAPSHOT.uploadedAt,
  uploadedBy: REFERENCE_LPJ_SNAPSHOT.uploadedBy,
  status: 'BERHASIL',
  totalBarisDibaca: REFERENCE_LPJ_SNAPSHOT.records.length,
  totalBarisValid: REFERENCE_LPJ_SNAPSHOT.records.length,
  ringkasanDiff: {
    baru: REFERENCE_LPJ_SNAPSHOT.records.length,
    berubah: 0,
    tidakBerubah: 0,
    tidakDitemukan: 0,
  },
  catatan:
    'Data acuan resmi Laporan Pertanggungjawaban Pengesahan Keuangan BAPPERIDA Kabupaten Nagekeo (4 Program Resmi).',
};

export function loadImportHistory(): ImportHistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify([SEED_HISTORY_ENTRY]));
      return [SEED_HISTORY_ENTRY];
    }
    const parsed = JSON.parse(raw) as ImportHistoryEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify([SEED_HISTORY_ENTRY]));
      return [SEED_HISTORY_ENTRY];
    }
    const hasLegacySeed = parsed.some((e) => e.id === 'hist-lpj-2025-ref');
    if (hasLegacySeed) {
      const migrated = parsed.map((e) =>
        e.id === 'hist-lpj-2025-ref' ? SEED_HISTORY_ENTRY : e
      );
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
    }
    return parsed;
  } catch {
    return [SEED_HISTORY_ENTRY];
  }
}

export function addImportHistoryEntry(entry: ImportHistoryEntry): ImportHistoryEntry[] {
  const existing = loadImportHistory();
  const updated = [entry, ...existing];
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors cleanly
  }
  return updated;
}

export function resetImportHistoryToSeed(): ImportHistoryEntry[] {
  const seeded = [SEED_HISTORY_ENTRY];
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(seeded));
  } catch {
    // Ignore
  }
  return seeded;
}
