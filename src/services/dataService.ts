import { DEFAULT_APP_CONFIG, INITIAL_DEMO_ACCOUNTS } from '../config/appConfig';
import { REFERENCE_LPJ_SNAPSHOT } from '../data/referenceLpjData';
import { AppConfig, Snapshot, UserAccount } from '../types/budget';

const SNAPSHOTS_KEY = 'sipanggar_snapshots_v1';
const CONFIG_KEY = 'sipanggar_config_v1';
const ACCOUNTS_KEY = 'sipanggar_accounts_v1';
const ACTIVE_USER_KEY = 'sipanggar_active_user_id_v1';

export function loadSnapshots(): Snapshot[] {
  try {
    const raw = localStorage.getItem(SNAPSHOTS_KEY);
    if (!raw) {
      localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify([REFERENCE_LPJ_SNAPSHOT]));
      return [REFERENCE_LPJ_SNAPSHOT];
    }
    const parsed = JSON.parse(raw) as Snapshot[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify([REFERENCE_LPJ_SNAPSHOT]));
      return [REFERENCE_LPJ_SNAPSHOT];
    }
    const hasLegacySeed = parsed.some((s) => s.id === 'snap-lpj-2025-ref');
    if (hasLegacySeed) {
      const migrated = parsed.map((s) =>
        s.id === 'snap-lpj-2025-ref' ? { ...REFERENCE_LPJ_SNAPSHOT, isActive: s.isActive } : s
      );
      localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(migrated));
      return migrated;
    }
    return parsed;
  } catch {
    return [REFERENCE_LPJ_SNAPSHOT];
  }
}

export function saveSnapshots(snapshots: Snapshot[]): void {
  try {
    localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(snapshots));
  } catch {
    // Ignore storage quota errors
  }
}

export function addAndActivateSnapshot(newSnapshot: Snapshot): Snapshot[] {
  const current = loadSnapshots();
  const deactivatedSameYear = current.map((s) =>
    s.tahun === newSnapshot.tahun ? { ...s, isActive: false } : s
  );
  const updated = [{ ...newSnapshot, isActive: true }, ...deactivatedSameYear];
  saveSnapshots(updated);
  return updated;
}

export function setActiveSnapshot(snapshotId: string): Snapshot[] {
  const current = loadSnapshots();
  const target = current.find((s) => s.id === snapshotId);
  if (!target) return current;

  const updated = current.map((s) =>
    s.tahun === target.tahun ? { ...s, isActive: s.id === snapshotId } : s
  );
  saveSnapshots(updated);
  return updated;
}

export function deleteSnapshot(snapshotId: string): Snapshot[] {
  const current = loadSnapshots();
  const target = current.find((s) => s.id === snapshotId);
  if (!target || target.isReferenceSeed) return current;

  let remaining = current.filter((s) => s.id !== snapshotId);
  if (remaining.length === 0) {
    remaining = [REFERENCE_LPJ_SNAPSHOT];
  }

  const hasActiveForYear = remaining.some((s) => s.tahun === target.tahun && s.isActive);
  if (!hasActiveForYear) {
    const fallbackIdx = remaining.findIndex((s) => s.tahun === target.tahun);
    if (fallbackIdx >= 0) {
      remaining = remaining.map((s, idx) =>
        idx === fallbackIdx ? { ...s, isActive: true } : s
      );
    }
  }

  saveSnapshots(remaining);
  return remaining;
}

export function resetSnapshotsToReference(): Snapshot[] {
  const seeded = [REFERENCE_LPJ_SNAPSHOT];
  saveSnapshots(seeded);
  return seeded;
}

export function loadAppConfig(): AppConfig {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return DEFAULT_APP_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AppConfig>;
    const migratedDefaultTahun =
      parsed.defaultTahun === 2025 ? 2026 : parsed.defaultTahun ?? DEFAULT_APP_CONFIG.defaultTahun;
    return {
      ...DEFAULT_APP_CONFIG,
      ...parsed,
      defaultTahun: migratedDefaultTahun,
      thresholds: {
        ...DEFAULT_APP_CONFIG.thresholds,
        ...(parsed.thresholds || {}),
      },
      integration: {
        ...DEFAULT_APP_CONFIG.integration,
        ...(parsed.integration || {}),
      },
    };
  } catch {
    return DEFAULT_APP_CONFIG;
  }
}

export function saveAppConfig(config: AppConfig): AppConfig {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore
  }
  return config;
}

export function loadAccounts(): UserAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) {
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(INITIAL_DEMO_ACCOUNTS));
      return INITIAL_DEMO_ACCOUNTS;
    }
    const parsed = JSON.parse(raw) as UserAccount[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_DEMO_ACCOUNTS;
  } catch {
    return INITIAL_DEMO_ACCOUNTS;
  }
}

export function saveAccounts(accounts: UserAccount[]): void {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore
  }
}

export function loadActiveUserId(): string {
  try {
    return localStorage.getItem(ACTIVE_USER_KEY) || INITIAL_DEMO_ACCOUNTS[0].id;
  } catch {
    return INITIAL_DEMO_ACCOUNTS[0].id;
  }
}

export function saveActiveUserId(userId: string): void {
  try {
    localStorage.setItem(ACTIVE_USER_KEY, userId);
  } catch {
    // Ignore
  }
}

export async function syncSnapshotToExternalBackend(
  snapshot: Snapshot,
  config: AppConfig
): Promise<{ ok: boolean; message: string; syncedAt?: string }> {
  const { provider, endpointUrl, spreadsheetId, sheetName } = config.integration;

  if (provider === 'browser-temp') {
    return {
      ok: false,
      message:
        'Mode penyimpanan saat ini adalah Penyimpanan Sementara Browser (localStorage). Konfigurasikan URL Google Apps Script Web App atau REST API pada halaman Pengaturan untuk penyimpanan permanen.',
    };
  }

  if (!endpointUrl || !endpointUrl.startsWith('http')) {
    return {
      ok: false,
      message: 'URL endpoint tujuan belum valid. Masukkan URL https:// yang aktif pada Pengaturan.',
    };
  }

  try {
    const payload = {
      source: 'SIPANGGAR_BAPPERIDA_NAGEKEO',
      provider,
      spreadsheetId,
      sheetName,
      snapshotMeta: {
        id: snapshot.id,
        tahun: snapshot.tahun,
        periodeLabel: snapshot.periodeLabel,
        isCumulative: snapshot.isCumulative,
        fileName: snapshot.fileName,
        uploadedAt: snapshot.uploadedAt,
        uploadedBy: snapshot.uploadedBy,
        totalPagu: snapshot.totalPagu,
        totalRealisasi: snapshot.totalRealisasi,
        totalSisa: snapshot.totalSisa,
      },
      records: snapshot.records,
    };

    const response = await fetch(endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      return {
        ok: false,
        message: `Server tujuan mengembalikan status HTTP ${response.status}. Data tetap tersimpan sementara di browser.`,
      };
    }

    const syncedAt = new Date().toISOString();
    return {
      ok: true,
      message: `Sinkronisasi ke ${provider === 'gas-webhook' ? 'Google Apps Script / Spreadsheet' : 'REST API'} berhasil.`,
      syncedAt,
    };
  } catch (err) {
    return {
      ok: false,
      message: `Gagal terhubung ke endpoint eksternal (${err instanceof Error ? err.message : 'Network error'}). Data lokal browser tetap aman untuk sesi ini.`,
    };
  }
}
