import {
  AppConfig,
  ImportHistoryEntry,
  Snapshot,
  UserAccount,
  UserRole,
} from '../types/budget';
import { authenticatedFetch, ApiError } from './authService';

export async function commitSnapshotApi(
  snapshot: Snapshot,
  historyEntry: ImportHistoryEntry
): Promise<{ snapshots: Snapshot[]; history: ImportHistoryEntry[] }> {
  return authenticatedFetch<{ snapshots: Snapshot[]; history: ImportHistoryEntry[] }>(
    '/api/snapshots',
    {
      method: 'POST',
      body: JSON.stringify({ snapshot, historyEntry }),
    }
  );
}

export async function activateSnapshotApi(
  snapshotId: string
): Promise<{ snapshots: Snapshot[] }> {
  return authenticatedFetch<{ snapshots: Snapshot[] }>(
    `/api/snapshots/${encodeURIComponent(snapshotId)}/activate`,
    {
      method: 'POST',
    }
  );
}

export async function deleteSnapshotApi(
  snapshotId: string
): Promise<{ snapshots: Snapshot[] }> {
  return authenticatedFetch<{ snapshots: Snapshot[] }>(
    `/api/snapshots/${encodeURIComponent(snapshotId)}`,
    {
      method: 'DELETE',
    }
  );
}

export async function resetSnapshotsApi(): Promise<{
  snapshots: Snapshot[];
  history: ImportHistoryEntry[];
}> {
  return authenticatedFetch<{ snapshots: Snapshot[]; history: ImportHistoryEntry[] }>(
    '/api/snapshots/reset',
    {
      method: 'POST',
    }
  );
}

export async function saveConfigApi(config: AppConfig): Promise<{ config: AppConfig }> {
  return authenticatedFetch<{ config: AppConfig }>('/api/config', {
    method: 'PUT',
    body: JSON.stringify({ config }),
  });
}

export async function createUserApi(payload: {
  username: string;
  namaLengkap: string;
  jabatan: string;
  nip?: string;
  role: UserRole;
  password: string;
}): Promise<{ accounts: UserAccount[] }> {
  return authenticatedFetch<{ accounts: UserAccount[] }>('/api/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateUserApi(
  userId: string,
  payload: { aktif?: boolean; newPassword?: string }
): Promise<{ accounts: UserAccount[] }> {
  return authenticatedFetch<{ accounts: UserAccount[] }>(
    `/api/users/${encodeURIComponent(userId)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    }
  );
}

export async function syncSnapshotToExternalBackend(
  snapshot: Snapshot,
  config: AppConfig
): Promise<{ ok: boolean; message: string; syncedAt?: string }> {
  const { provider, endpointUrl } = config.integration;

  if (provider === 'browser-temp') {
    return {
      ok: false,
      message:
        'Mode penyimpanan saat ini adalah Penyimpanan Server Lokal Terproteksi. Pilih Google Apps Script atau REST API pada Pengaturan untuk sinkronisasi eksternal.',
    };
  }

  try {
    return await authenticatedFetch<{ ok: boolean; message: string; syncedAt?: string }>(
      '/api/sync',
      {
        method: 'POST',
        body: JSON.stringify({
          provider,
          endpointUrl,
          snapshot: {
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
            records: snapshot.records,
          },
        }),
      }
    );
  } catch (err) {
    if (err instanceof ApiError) {
      return { ok: false, message: err.message };
    }
    return {
      ok: false,
      message: `Gagal terhubung ke server sinkronisasi: ${
        err instanceof Error ? err.message : 'Network error'
      }`,
    };
  }
}
