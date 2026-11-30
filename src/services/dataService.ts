import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { DEFAULT_APP_CONFIG } from '../config/appConfig';
import { REFERENCE_LPJ_SNAPSHOT } from '../data/referenceLpjData';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AppConfig,
  BootstrapResponse,
  ImportHistoryEntry,
  SecurityAuditEvent,
  SecurityEventType,
  Snapshot,
  UserAccount,
  UserRole,
} from '../types/budget';
import { BOOTSTRAPPED_ADMIN_EMAIL, PRIMARY_ADMIN_INVITE_ID } from './authService';

export const SEED_HISTORY_ENTRY: ImportHistoryEntry = {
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
    'Data acuan awal resmi LPJ Pengesahan Keuangan BAPPERIDA Kabupaten Nagekeo.',
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (isPlainObject(value)) {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        clean[k] = stripUndefined(v);
      }
    }
    return clean as T;
  }
  return value;
}

export function sanitizeId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  if (cleaned.length >= 2) return cleaned;
  return `${fallbackPrefix}_${Date.now()}`;
}

function sanitizeSnapshotForFirestore(snapshot: Snapshot, uid: string): Record<string, unknown> {
  const cleanId = sanitizeId(snapshot.id, 'snap');
  const payload: Record<string, unknown> = {
    id: cleanId,
    tahun: Math.trunc(Number(snapshot.tahun) || 2026),
    periodeLabel: (snapshot.periodeLabel || 'Pembaruan Kertas Kerja').slice(0, 120),
    isCumulative: Boolean(snapshot.isCumulative),
    isActive: Boolean(snapshot.isActive),
    fileName: (snapshot.fileName || 'Kertas_Kerja.xlsx').slice(0, 200),
    sheetName: (snapshot.sheetName || 'Sheet1').slice(0, 120),
    uploadedAt: (snapshot.uploadedAt || new Date().toISOString()).slice(0, 64),
    uploadedBy: (snapshot.uploadedBy || 'Admin Keuangan').slice(0, 160),
    records: stripUndefined(snapshot.records.slice(0, 3500)),
    totalPagu: Number(snapshot.totalPagu) || 0,
    totalRealisasi: Number(snapshot.totalRealisasi) || 0,
    totalSisa: Number(snapshot.totalSisa) || 0,
    persentaseRealisasi: Number(snapshot.persentaseRealisasi) || 0,
    updatedByUid: uid,
    updatedAt: serverTimestamp(),
  };

  if (
    typeof snapshot.bulanSnapshot === 'number' &&
    snapshot.bulanSnapshot >= 1 &&
    snapshot.bulanSnapshot <= 12
  ) {
    payload.bulanSnapshot = Math.trunc(snapshot.bulanSnapshot);
  }
  if (
    snapshot.triwulan &&
    (['TW1', 'TW2', 'TW3', 'TW4'] as const).includes(snapshot.triwulan)
  ) {
    payload.triwulan = snapshot.triwulan;
  }
  if (typeof snapshot.isReferenceSeed === 'boolean') {
    payload.isReferenceSeed = snapshot.isReferenceSeed;
  }
  if (typeof snapshot.catatan === 'string' && snapshot.catatan.trim().length > 0) {
    payload.catatan = snapshot.catatan.trim().slice(0, 500);
  }

  return payload;
}

function sanitizeConfigForFirestore(config: AppConfig): AppConfig {
  return {
    instansi: String(config.instansi || DEFAULT_APP_CONFIG.instansi).slice(0, 160),
    namaAplikasi: String(config.namaAplikasi || DEFAULT_APP_CONFIG.namaAplikasi).slice(0, 80),
    kepanjanganAplikasi: String(
      config.kepanjanganAplikasi || DEFAULT_APP_CONFIG.kepanjanganAplikasi
    ).slice(0, 160),
    kabupaten: String(config.kabupaten || DEFAULT_APP_CONFIG.kabupaten).slice(0, 120),
    defaultTahun: Math.min(2040, Math.max(2020, Math.trunc(Number(config.defaultTahun) || 2026))),
    thresholds: {
      rendahMaxPercent: Math.max(
        5,
        Math.min(95, Number(config.thresholds?.rendahMaxPercent) || 50)
      ),
      targetSerapanPercent: Math.max(
        10,
        Math.min(100, Number(config.thresholds?.targetSerapanPercent) || 75)
      ),
    },
    integration: stripUndefined({
      provider: config.integration?.provider || 'browser-temp',
      endpointUrl: String(config.integration?.endpointUrl || '').slice(0, 500),
      spreadsheetId: String(config.integration?.spreadsheetId || '').slice(0, 160),
      sheetName: String(config.integration?.sheetName || 'SIPANGGAR_SNAPSHOT').slice(0, 120),
      autoSyncOnImport: Boolean(config.integration?.autoSyncOnImport),
      lastSyncAt: config.integration?.lastSyncAt
        ? String(config.integration.lastSyncAt).slice(0, 64)
        : undefined,
      lastSyncMessage: config.integration?.lastSyncMessage
        ? String(config.integration.lastSyncMessage).slice(0, 300)
        : undefined,
    }),
    penandatanganNama: String(config.penandatanganNama || '').slice(0, 160),
    penandatanganNip: String(config.penandatanganNip || '').slice(0, 40),
    penandatanganJabatan: String(config.penandatanganJabatan || '').slice(0, 160),
  };
}

function snapshotFromFirestoreDoc(data: Record<string, unknown>): Snapshot {
  return {
    id: String(data.id),
    tahun: Number(data.tahun),
    periodeLabel: String(data.periodeLabel),
    bulanSnapshot:
      typeof data.bulanSnapshot === 'number' ? data.bulanSnapshot : undefined,
    triwulan:
      typeof data.triwulan === 'string'
        ? (data.triwulan as Snapshot['triwulan'])
        : undefined,
    isCumulative: Boolean(data.isCumulative),
    isActive: Boolean(data.isActive),
    isReferenceSeed:
      typeof data.isReferenceSeed === 'boolean' ? data.isReferenceSeed : undefined,
    fileName: String(data.fileName),
    sheetName: String(data.sheetName),
    uploadedAt: String(data.uploadedAt),
    uploadedBy: String(data.uploadedBy),
    records: Array.isArray(data.records) ? (data.records as Snapshot['records']) : [],
    totalPagu: Number(data.totalPagu) || 0,
    totalRealisasi: Number(data.totalRealisasi) || 0,
    totalSisa: Number(data.totalSisa) || 0,
    persentaseRealisasi: Number(data.persentaseRealisasi) || 0,
    catatan: typeof data.catatan === 'string' ? data.catatan : undefined,
  };
}

function makeAuditEvent(
  eventType: SecurityEventType,
  actor: UserAccount,
  status: 'BERHASIL' | 'DITOLAK',
  detail: string
): SecurityAuditEvent {
  return {
    id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    eventType,
    username: actor.email || actor.username,
    ip: 'Firebase Auth',
    status,
    detail: detail.slice(0, 300),
  };
}

async function appendAuditEvent(
  actor: UserAccount,
  event: SecurityAuditEvent
): Promise<SecurityAuditEvent[]> {
  const uid = actor.uid!;
  const auditRef = doc(db, 'workspace', 'auditFeed');
  let existingEvents: SecurityAuditEvent[] = [];
  try {
    const snap = await getDoc(auditRef);
    if (snap.exists() && Array.isArray(snap.data().events)) {
      existingEvents = snap.data().events as SecurityAuditEvent[];
    }
    const nextEvents = stripUndefined([event, ...existingEvents].slice(0, 150));
    if (snap.exists()) {
      await updateDoc(auditRef, {
        events: nextEvents,
        updatedByUid: uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(auditRef, {
        docType: 'auditFeed',
        events: nextEvents,
        updatedByUid: uid,
        updatedAt: serverTimestamp(),
      });
    }
    return nextEvents;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'workspace/auditFeed');
  }
}

async function seedInitialWorkspace(adminUser: UserAccount): Promise<{
  config: AppConfig;
  snapshotIds: string[];
  history: ImportHistoryEntry[];
  accounts: UserAccount[];
  auditEvents: SecurityAuditEvent[];
}> {
  const uid = adminUser.uid!;
  const cleanConfig = sanitizeConfigForFirestore(DEFAULT_APP_CONFIG);
  const initialAccount: UserAccount = stripUndefined({
    id: PRIMARY_ADMIN_INVITE_ID,
    uid,
    boundUid: uid,
    email: adminUser.email,
    username: adminUser.username,
    namaLengkap: adminUser.namaLengkap,
    jabatan: adminUser.jabatan,
    nip: adminUser.nip,
    role: 'ADMIN' as UserRole,
    aktif: true,
    createdAt: new Date().toISOString(),
  });
  const initialEvent = makeAuditEvent(
    'ADMIN_CLAIM',
    adminUser,
    'BERHASIL',
    'Inisialisasi workspace SIPANGGAR dan data acuan LPJ Pengesahan Keuangan 2026 di Firestore.'
  );

  try {
    await setDoc(doc(db, 'workspace', 'config'), {
      docType: 'config',
      config: cleanConfig,
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'workspace/config');
  }

  try {
    await setDoc(
      doc(db, 'snapshots', REFERENCE_LPJ_SNAPSHOT.id),
      sanitizeSnapshotForFirestore(REFERENCE_LPJ_SNAPSHOT, uid)
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `snapshots/${REFERENCE_LPJ_SNAPSHOT.id}`);
  }

  try {
    await setDoc(doc(db, 'workspace', 'catalog'), {
      docType: 'catalog',
      snapshotIds: [REFERENCE_LPJ_SNAPSHOT.id],
      history: stripUndefined([SEED_HISTORY_ENTRY]),
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'workspace/catalog');
  }

  try {
    const usersSnap = await getDoc(doc(db, 'workspace', 'usersIndex'));
    if (!usersSnap.exists()) {
      await setDoc(doc(db, 'workspace', 'usersIndex'), {
        docType: 'usersIndex',
        accounts: [initialAccount],
        updatedByUid: uid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'workspace/usersIndex');
  }

  try {
    const auditSnap = await getDoc(doc(db, 'workspace', 'auditFeed'));
    if (!auditSnap.exists()) {
      await setDoc(doc(db, 'workspace', 'auditFeed'), {
        docType: 'auditFeed',
        events: [initialEvent],
        updatedByUid: uid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'workspace/auditFeed');
  }

  return {
    config: cleanConfig,
    snapshotIds: [REFERENCE_LPJ_SNAPSHOT.id],
    history: [SEED_HISTORY_ENTRY],
    accounts: [initialAccount],
    auditEvents: [initialEvent],
  };
}

export async function loadWorkspaceBootstrap(
  currentUser: UserAccount
): Promise<BootstrapResponse> {
  const configRef = doc(db, 'workspace', 'config');
  const catalogRef = doc(db, 'workspace', 'catalog');

  let configSnap;
  let catalogSnap;
  try {
    [configSnap, catalogSnap] = await Promise.all([
      getDoc(configRef),
      getDoc(catalogRef),
    ]);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'workspace/config');
  }

  let config: AppConfig = DEFAULT_APP_CONFIG;
  let snapshotIds: string[] = [];
  let history: ImportHistoryEntry[] = [];

  if (!configSnap.exists() || !catalogSnap.exists()) {
    if (currentUser.role === 'ADMIN') {
      const seeded = await seedInitialWorkspace(currentUser);
      config = seeded.config;
      snapshotIds = seeded.snapshotIds;
      history = seeded.history;
    } else {
      throw new Error(
        'Database SIPANGGAR belum diinisialisasi. Administrator Keuangan (sekretariatbapperidangk@gmail.com) perlu masuk terlebih dahulu.'
      );
    }
  } else {
    config = sanitizeConfigForFirestore(
      (configSnap.data().config as AppConfig) ?? DEFAULT_APP_CONFIG
    );
    const catalogData = catalogSnap.data();
    snapshotIds = Array.isArray(catalogData.snapshotIds)
      ? (catalogData.snapshotIds as string[])
      : [];
    history = Array.isArray(catalogData.history)
      ? (catalogData.history as ImportHistoryEntry[])
      : [];
  }

  const snapshotDocs = await Promise.all(
    snapshotIds.map(async (id) => {
      const path = `snapshots/${id}`;
      try {
        return await getDoc(doc(db, 'snapshots', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, path);
      }
    })
  );

  const snapshots = snapshotDocs
    .filter((snap) => snap.exists())
    .map((snap) => snapshotFromFirestoreDoc(snap.data() as Record<string, unknown>));

  let accounts: UserAccount[] = [];
  let securityLogs: SecurityAuditEvent[] = [];

  if (currentUser.role === 'ADMIN') {
    const usersIndexRef = doc(db, 'workspace', 'usersIndex');
    const auditFeedRef = doc(db, 'workspace', 'auditFeed');

    try {
      const [usersSnap, auditSnap] = await Promise.all([
        getDoc(usersIndexRef),
        getDoc(auditFeedRef),
      ]);
      if (usersSnap.exists() && Array.isArray(usersSnap.data().accounts)) {
        accounts = usersSnap.data().accounts as UserAccount[];
      }
      if (auditSnap.exists() && Array.isArray(auditSnap.data().events)) {
        securityLogs = auditSnap.data().events as SecurityAuditEvent[];
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, 'workspace/usersIndex');
    }

    // Bootstrapped admin can also read /loginLogs collection and merge chronological audit history
    if (currentUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) {
      try {
        const loginSnap = await getDocs(
          query(collection(db, 'loginLogs'), orderBy('createdAt', 'desc'), limit(50))
        );
        const loginEvents: SecurityAuditEvent[] = loginSnap.docs.map((d) => {
          const data = d.data();
          const ts =
            data.createdAt instanceof Timestamp
              ? data.createdAt.toDate().toISOString()
              : new Date().toISOString();
          return {
            id: String(data.id),
            timestamp: ts,
            eventType: (String(data.eventType) as SecurityEventType) || 'LOGIN_SUCCESS',
            username: String(data.email || ''),
            ip: 'Google OAuth',
            status: data.status === 'DITOLAK' ? 'DITOLAK' : 'BERHASIL',
            detail: String(data.detail || ''),
          };
        });
        securityLogs = [...securityLogs, ...loginEvents]
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
          .slice(0, 150);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'loginLogs');
      }
    }
  }

  return {
    user: currentUser,
    snapshots,
    history,
    config,
    accounts,
    securityLogs,
    envPasscodeConfigured: false,
  };
}

export async function commitSnapshotApi(
  newSnapshot: Snapshot,
  historyEntry: ImportHistoryEntry,
  currentSnapshots: Snapshot[],
  currentHistory: ImportHistoryEntry[],
  currentUser: UserAccount
): Promise<{ snapshots: Snapshot[]; history: ImportHistoryEntry[] }> {
  const uid = currentUser.uid!;
  const cleanSnapshot: Snapshot = {
    ...newSnapshot,
    id: sanitizeId(newSnapshot.id, 'snap'),
  };

  // Deactivate previously active snapshots in the same fiscal year
  const toDeactivate = currentSnapshots.filter(
    (s) => s.tahun === cleanSnapshot.tahun && s.isActive && s.id !== cleanSnapshot.id
  );
  await Promise.all(
    toDeactivate.map(async (s) => {
      const path = `snapshots/${s.id}`;
      try {
        await updateDoc(doc(db, 'snapshots', s.id), {
          isActive: false,
          updatedByUid: uid,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    })
  );

  // Create new snapshot document
  const snapPath = `snapshots/${cleanSnapshot.id}`;
  try {
    await setDoc(
      doc(db, 'snapshots', cleanSnapshot.id),
      sanitizeSnapshotForFirestore(cleanSnapshot, uid)
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, snapPath);
  }

  const nextSnapshots = [
    cleanSnapshot,
    ...currentSnapshots.map((s) =>
      s.tahun === cleanSnapshot.tahun ? { ...s, isActive: false } : s
    ),
  ];
  const nextHistory = [historyEntry, ...currentHistory].slice(0, 200);
  const nextSnapshotIds = Array.from(new Set(nextSnapshots.map((s) => s.id))).slice(0, 100);

  try {
    await updateDoc(doc(db, 'workspace', 'catalog'), {
      snapshotIds: nextSnapshotIds,
      history: stripUndefined(nextHistory),
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'workspace/catalog');
  }

  await appendAuditEvent(
    currentUser,
    makeAuditEvent(
      'SNAPSHOT_IMPORTED',
      currentUser,
      'BERHASIL',
      `Mengimpor snapshot ${cleanSnapshot.periodeLabel} (${cleanSnapshot.tahun}) sebanyak ${cleanSnapshot.records.length} rekening.`
    )
  );

  return { snapshots: nextSnapshots, history: nextHistory };
}

export async function activateSnapshotApi(
  snapshotId: string,
  currentSnapshots: Snapshot[],
  currentUser: UserAccount
): Promise<{ snapshots: Snapshot[] }> {
  const uid = currentUser.uid!;
  const target = currentSnapshots.find((s) => s.id === snapshotId);
  if (!target) {
    throw new Error('Snapshot tidak ditemukan.');
  }

  const sameYear = currentSnapshots.filter((s) => s.tahun === target.tahun);
  await Promise.all(
    sameYear.map(async (s) => {
      const shouldBeActive = s.id === snapshotId;
      if (s.isActive === shouldBeActive) return;
      const path = `snapshots/${s.id}`;
      try {
        await updateDoc(doc(db, 'snapshots', s.id), {
          isActive: shouldBeActive,
          updatedByUid: uid,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    })
  );

  const nextSnapshots = currentSnapshots.map((s) =>
    s.tahun === target.tahun ? { ...s, isActive: s.id === snapshotId } : s
  );

  await appendAuditEvent(
    currentUser,
    makeAuditEvent(
      'SNAPSHOT_ACTIVATED',
      currentUser,
      'BERHASIL',
      `Mengaktifkan snapshot ${target.periodeLabel} (${target.tahun}).`
    )
  );

  return { snapshots: nextSnapshots };
}

export async function deleteSnapshotApi(
  snapshotId: string,
  currentSnapshots: Snapshot[],
  currentHistory: ImportHistoryEntry[],
  currentUser: UserAccount
): Promise<{ snapshots: Snapshot[] }> {
  const uid = currentUser.uid!;
  const target = currentSnapshots.find((s) => s.id === snapshotId);
  if (!target) {
    throw new Error('Snapshot tidak ditemukan.');
  }
  if (target.isReferenceSeed) {
    throw new Error('Snapshot referensi acuan awal tidak dapat dihapus.');
  }

  const path = `snapshots/${snapshotId}`;
  try {
    await deleteDoc(doc(db, 'snapshots', snapshotId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }

  let nextSnapshots = currentSnapshots.filter((s) => s.id !== snapshotId);
  if (target.isActive) {
    const fallback = nextSnapshots.find((s) => s.tahun === target.tahun);
    if (fallback) {
      try {
        await updateDoc(doc(db, 'snapshots', fallback.id), {
          isActive: true,
          updatedByUid: uid,
          updatedAt: serverTimestamp(),
        });
        nextSnapshots = nextSnapshots.map((s) =>
          s.id === fallback.id ? { ...s, isActive: true } : s
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `snapshots/${fallback.id}`);
      }
    }
  }

  try {
    await updateDoc(doc(db, 'workspace', 'catalog'), {
      snapshotIds: nextSnapshots.map((s) => s.id).slice(0, 100),
      history: stripUndefined(currentHistory.slice(0, 200)),
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'workspace/catalog');
  }

  await appendAuditEvent(
    currentUser,
    makeAuditEvent(
      'SNAPSHOT_DELETED',
      currentUser,
      'BERHASIL',
      `Menghapus snapshot ${target.periodeLabel} (${target.tahun}).`
    )
  );

  return { snapshots: nextSnapshots };
}

export async function resetSnapshotsApi(
  currentSnapshots: Snapshot[],
  currentUser: UserAccount
): Promise<{ snapshots: Snapshot[]; history: ImportHistoryEntry[] }> {
  const uid = currentUser.uid!;
  const extras = currentSnapshots.filter((s) => s.id !== REFERENCE_LPJ_SNAPSHOT.id);

  await Promise.all(
    extras.map(async (s) => {
      try {
        await deleteDoc(doc(db, 'snapshots', s.id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `snapshots/${s.id}`);
      }
    })
  );

  try {
    await setDoc(
      doc(db, 'snapshots', REFERENCE_LPJ_SNAPSHOT.id),
      sanitizeSnapshotForFirestore(REFERENCE_LPJ_SNAPSHOT, uid)
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `snapshots/${REFERENCE_LPJ_SNAPSHOT.id}`);
  }

  const nextHistory = [SEED_HISTORY_ENTRY];
  try {
    await updateDoc(doc(db, 'workspace', 'catalog'), {
      snapshotIds: [REFERENCE_LPJ_SNAPSHOT.id],
      history: stripUndefined(nextHistory),
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'workspace/catalog');
  }

  await appendAuditEvent(
    currentUser,
    makeAuditEvent(
      'DATA_RESET',
      currentUser,
      'BERHASIL',
      'Mengembalikan data ke snapshot acuan resmi LPJ Pengesahan Keuangan 2026.'
    )
  );

  return { snapshots: [REFERENCE_LPJ_SNAPSHOT], history: nextHistory };
}

export async function saveConfigApi(
  config: AppConfig,
  currentUser: UserAccount
): Promise<{ config: AppConfig }> {
  const uid = currentUser.uid!;
  const cleanConfig = sanitizeConfigForFirestore(config);
  const configRef = doc(db, 'workspace', 'config');

  try {
    await updateDoc(configRef, {
      config: cleanConfig,
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'workspace/config');
  }

  await appendAuditEvent(
    currentUser,
    makeAuditEvent(
      'CONFIG_UPDATED',
      currentUser,
      'BERHASIL',
      'Memperbarui pengaturan instansi, ambang batas serapan, atau integrasi eksternal.'
    )
  );

  return { config: cleanConfig };
}

export async function createUserInviteApi(
  payload: {
    email: string;
    namaLengkap: string;
    jabatan: string;
    nip?: string;
    role: UserRole;
  },
  currentAccounts: UserAccount[],
  currentUser: UserAccount
): Promise<{ accounts: UserAccount[] }> {
  const uid = currentUser.uid!;
  const cleanEmail = payload.email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Format alamat email Google tidak valid.');
  }

  if (
    currentAccounts.some(
      (acc) => (acc.email || '').trim().toLowerCase() === cleanEmail
    )
  ) {
    throw new Error(`Email Google (${cleanEmail}) sudah terdaftar pada daftar akses.`);
  }

  const inviteId = sanitizeId(
    `inv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    'inv'
  );
  const cleanNip = payload.nip?.trim();

  const inviteDoc = stripUndefined({
    id: inviteId,
    email: cleanEmail,
    namaLengkap: payload.namaLengkap.trim().slice(0, 160),
    jabatan: payload.jabatan.trim().slice(0, 160),
    nip: cleanNip ? cleanNip.slice(0, 40) : undefined,
    role: payload.role,
    aktif: true,
    createdByUid: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(doc(db, 'invites', inviteId), inviteDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `invites/${inviteId}`);
  }

  const newAccount: UserAccount = stripUndefined({
    id: inviteId,
    email: cleanEmail,
    username: cleanEmail.split('@')[0] || cleanEmail,
    namaLengkap: payload.namaLengkap.trim(),
    jabatan: payload.jabatan.trim(),
    nip: cleanNip || undefined,
    role: payload.role,
    aktif: true,
    createdAt: new Date().toISOString(),
  });

  const nextAccounts = [...currentAccounts, newAccount];
  try {
    await updateDoc(doc(db, 'workspace', 'usersIndex'), {
      accounts: stripUndefined(nextAccounts),
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'workspace/usersIndex');
  }

  await appendAuditEvent(
    currentUser,
    makeAuditEvent(
      'USER_CREATED',
      currentUser,
      'BERHASIL',
      `Menambahkan izin akses Google (${cleanEmail}) sebagai ${payload.role}.`
    )
  );

  return { accounts: nextAccounts };
}

export async function updateUserInviteApi(
  inviteId: string,
  payload: { aktif?: boolean; role?: UserRole },
  currentAccounts: UserAccount[],
  currentUser: UserAccount
): Promise<{ accounts: UserAccount[] }> {
  const uid = currentUser.uid!;
  const target = currentAccounts.find((a) => a.id === inviteId);
  if (!target) {
    throw new Error('Akun pengguna tidak ditemukan.');
  }
  if (inviteId === currentUser.id) {
    throw new Error('Tidak dapat mengubah status atau peran akun yang sedang dipakai.');
  }
  if ((target.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) {
    throw new Error('Akun Administrator utama tidak dapat dinonaktifkan atau diturunkan perannya.');
  }

  const nextAktif = payload.aktif !== undefined ? payload.aktif : target.aktif;
  const nextRole = payload.role !== undefined ? payload.role : target.role;

  // Read live invite doc to see boundUid if not in usersIndex yet
  let boundUid = target.boundUid;
  try {
    const invSnap = await getDoc(doc(db, 'invites', inviteId));
    if (invSnap.exists()) {
      const data = invSnap.data() as { boundUid?: string };
      if (data.boundUid) boundUid = data.boundUid;
      await updateDoc(doc(db, 'invites', inviteId), {
        aktif: nextAktif,
        role: nextRole,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `invites/${inviteId}`);
  }

  // Propagate immediately to bound member document so firestore.rules enforces revocation/role change instantly
  if (boundUid) {
    try {
      const memberSnap = await getDoc(doc(db, 'members', boundUid));
      if (memberSnap.exists()) {
        await updateDoc(doc(db, 'members', boundUid), {
          aktif: nextAktif,
          role: nextRole,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `members/${boundUid}`);
    }
  }

  const nextAccounts = currentAccounts.map((a) =>
    a.id === inviteId
      ? stripUndefined({
          ...a,
          boundUid,
          aktif: nextAktif,
          role: nextRole,
        })
      : a
  );

  try {
    await updateDoc(doc(db, 'workspace', 'usersIndex'), {
      accounts: stripUndefined(nextAccounts),
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'workspace/usersIndex');
  }

  await appendAuditEvent(
    currentUser,
    makeAuditEvent(
      'USER_UPDATED',
      currentUser,
      'BERHASIL',
      `Memperbarui akses ${target.email || target.username}: Status ${
        nextAktif ? 'Aktif' : 'Nonaktif'
      }, Peran ${nextRole}.`
    )
  );

  return { accounts: nextAccounts };
}

function isDisallowedSyncHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase();
  if (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }
  const parts = h.split('.').map(Number);
  if (parts.length === 4 && parts.every((n) => !Number.isNaN(n) && n >= 0 && n <= 255)) {
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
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
        'Penyimpanan aktif menggunakan Cloud Firestore Terproteksi. Pilih Google Apps Script atau REST API pada Pengaturan jika ingin mengirim salinan tambahan ke endpoint eksternal.',
    };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(endpointUrl.trim());
  } catch {
    return {
      ok: false,
      message: 'URL endpoint integrasi eksternal belum diisi atau tidak valid.',
    };
  }

  if (parsedUrl.protocol !== 'https:') {
    return {
      ok: false,
      message: 'Endpoint sinkronisasi eksternal wajib menggunakan protokol HTTPS.',
    };
  }

  if (isDisallowedSyncHost(parsedUrl.hostname)) {
    return {
      ok: false,
      message: 'Endpoint host lokal atau jaringan privat diblokir demi keamanan.',
    };
  }

  try {
    const res = await fetch(parsedUrl.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: 'SIPANGGAR_BAPPERIDA_NAGEKEO',
        provider,
        spreadsheetId: config.integration.spreadsheetId,
        sheetName: config.integration.sheetName,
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
    });

    if (!res.ok) {
      return {
        ok: false,
        message: `Endpoint eksternal mengembalikan status HTTP ${res.status}.`,
      };
    }

    const syncedAt = new Date().toISOString();
    return {
      ok: true,
      syncedAt,
      message: `Sinkronisasi berhasil dikirim ke ${parsedUrl.hostname}.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: `Gagal terhubung ke endpoint eksternal: ${
        err instanceof Error ? err.message : 'Network/CORS error'
      }`,
    };
  }
}
