export type UserRole = 'ADMIN' | 'PIMPINAN';

export type NavPageId =
  | 'dashboard'
  | 'data-anggaran'
  | 'realisasi-keuangan'
  | 'monitoring-triwulan'
  | 'monitoring-subkegiatan'
  | 'master-data'
  | 'import-excel'
  | 'laporan'
  | 'riwayat-pembaruan'
  | 'pengaturan';

export type SubkegiatanStatus = 'BELUM_TEREALISASI' | 'RENDAH' | 'BAIK';

export type PeriodMode = 'TAHUNAN' | 'TW1' | 'TW2' | 'TW3' | 'TW4';

export type FasePagu = 'PERUBAHAN' | 'PERGESERAN' | 'INDUK';

export type StorageProviderType = 'browser-temp' | 'gas-webhook' | 'rest-api';

export interface UserAccount {
  id: string;
  uid?: string;
  boundUid?: string;
  email?: string;
  username: string;
  namaLengkap: string;
  jabatan: string;
  nip?: string;
  role: UserRole;
  aktif: boolean;
  hasPassword?: boolean;
  createdAt?: string;
  lastLoginAt?: string;
}

export type SecurityEventType =
  | 'ADMIN_CLAIM'
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'ACCESS_DENIED'
  | 'LOCKOUT_TRIGGERED'
  | 'LOGOUT'
  | 'PASSWORD_CHANGED'
  | 'USER_CREATED'
  | 'USER_UPDATED'
  | 'SNAPSHOT_IMPORTED'
  | 'SNAPSHOT_ACTIVATED'
  | 'SNAPSHOT_DELETED'
  | 'DATA_RESET'
  | 'CONFIG_UPDATED'
  | 'EXTERNAL_SYNC';

export interface SecurityAuditEvent {
  id: string;
  timestamp: string;
  eventType: SecurityEventType;
  username: string;
  ip: string;
  status: 'BERHASIL' | 'DITOLAK';
  detail: string;
}

export interface AuthStatusResponse {
  needsInitialSetup: boolean;
  envPasscodeConfigured: boolean;
  instansi: string;
}

export interface BootstrapResponse {
  user: UserAccount;
  snapshots: Snapshot[];
  history: ImportHistoryEntry[];
  config: AppConfig;
  accounts: UserAccount[];
  securityLogs: SecurityAuditEvent[];
  envPasscodeConfigured: boolean;
}

export interface BudgetRecord {
  /** Composite key: tahun::programKode::kegiatanKode::subkegiatanKode::kodeRekening::sumberDana */
  compositeKey: string;
  tahun: number;
  programKode: string;
  programNama: string;
  kegiatanKode: string;
  kegiatanNama: string;
  subkegiatanKode: string;
  subkegiatanNama: string;
  kodeRekening: string;
  uraian: string;
  sumberDana: string;
  paguInduk: number;
  paguPergeseran: number;
  paguPerubahan: number;
  spjLsGaji: number;
  spjLsBarjas: number;
  spjUpGuTu: number;
  totalRealisasi: number;
  sisaAnggaran: number;
  persentaseRealisasi: number;
  warnings: string[];
}

export interface SubkegiatanSummary {
  key: string;
  programKode: string;
  programNama: string;
  kegiatanKode: string;
  kegiatanNama: string;
  subkegiatanKode: string;
  subkegiatanNama: string;
  paguInduk: number;
  paguPergeseran: number;
  paguAnggaran: number;
  totalRealisasi: number;
  sisaAnggaran: number;
  persentaseRealisasi: number;
  status: SubkegiatanStatus;
  jumlahRekening: number;
  sumberDanaList: string[];
  records: BudgetRecord[];
}

export interface KegiatanSummary {
  key: string;
  programKode: string;
  programNama: string;
  kegiatanKode: string;
  kegiatanNama: string;
  paguInduk: number;
  paguPergeseran: number;
  paguAnggaran: number;
  totalRealisasi: number;
  sisaAnggaran: number;
  persentaseRealisasi: number;
  subkegiatanCount: number;
  subkegiatanList: SubkegiatanSummary[];
}

export interface ProgramSummary {
  programKode: string;
  programNama: string;
  paguInduk: number;
  paguPergeseran: number;
  paguAnggaran: number;
  totalRealisasi: number;
  sisaAnggaran: number;
  persentaseRealisasi: number;
  kegiatanCount: number;
  subkegiatanCount: number;
  rekeningCount: number;
}

export interface SumberDanaSummary {
  sumberDana: string;
  paguAnggaran: number;
  totalRealisasi: number;
  sisaAnggaran: number;
  persentaseRealisasi: number;
  jumlahRekening: number;
}

export interface QuarterlyPoint {
  triwulan: 'TW1' | 'TW2' | 'TW3' | 'TW4';
  label: string;
  rentangBulan: string;
  paguTargetTriwulan: number;
  realisasiTriwulan: number | null;
  realisasiKumulatif: number | null;
  persentaseTriwulan: number | null;
  sumberData: 'HISTORIS_BULANAN' | 'BELUM_LENGKAP';
  catatan: string;
}

export interface DashboardSummary {
  totalPaguInduk: number;
  totalPaguPergeseran: number;
  totalPagu: number;
  totalRealisasi: number;
  totalSisa: number;
  persentaseRealisasi: number;
  totalPrograms: number;
  totalKegiatan: number;
  totalSubkegiatan: number;
  totalRekening: number;
  statusCounts: {
    belumTerealisasi: number;
    rendah: number;
    baik: number;
    total: number;
  };
  programs: ProgramSummary[];
  kegiatan: KegiatanSummary[];
  subkegiatan: SubkegiatanSummary[];
  sumberDana: SumberDanaSummary[];
  quarterly: {
    points: QuarterlyPoint[];
    isHistoryComplete: boolean;
    message: string;
  };
  validationWarnings: ValidationIssue[];
}

export interface Snapshot {
  id: string;
  tahun: number;
  periodeLabel: string;
  bulanSnapshot?: number; // 1..12 jika snapshot bulanan
  triwulan?: 'TW1' | 'TW2' | 'TW3' | 'TW4';
  isCumulative: boolean;
  isActive: boolean;
  isReferenceSeed?: boolean;
  fileName: string;
  sheetName: string;
  uploadedAt: string;
  uploadedBy: string;
  records: BudgetRecord[];
  totalPagu: number;
  totalRealisasi: number;
  totalSisa: number;
  persentaseRealisasi: number;
  catatan?: string;
}

export interface ImportHistoryEntry {
  id: string;
  snapshotId: string;
  tahun: number;
  periodeLabel: string;
  fileName: string;
  sheetName: string;
  uploadedAt: string;
  uploadedBy: string;
  status: 'BERHASIL' | 'GAGAL' | 'DIBATALKAN';
  totalBarisDibaca: number;
  totalBarisValid: number;
  ringkasanDiff: {
    baru: number;
    berubah: number;
    tidakBerubah: number;
    tidakDitemukan: number;
  };
  catatan: string;
}

export interface SnapshotDiffItem {
  compositeKey: string;
  kodeRekening: string;
  uraian: string;
  subkegiatanNama: string;
  sumberDana: string;
  statusDiff: 'BARU' | 'BERUBAH' | 'TIDAK_BERUBAH' | 'TIDAK_DITEMUKAN';
  paguLama: number;
  paguBaru: number;
  realisasiLama: number;
  realisasiBaru: number;
}

export interface SnapshotDiffSummary {
  items: SnapshotDiffItem[];
  baru: number;
  berubah: number;
  tidakBerubah: number;
  tidakDitemukan: number;
  deltaPagu: number;
  deltaRealisasi: number;
}

export interface ValidationIssue {
  id: string;
  severity: 'ERROR' | 'WARNING';
  rowNumber?: number;
  kodeRekening?: string;
  uraian?: string;
  message: string;
}

export interface ColumnMappingConfig {
  headerRowIndex: number;
  kodeRekening: string;
  uraian: string;
  paguInduk: string;
  paguPergeseran: string;
  paguPerubahan: string;
  sumberDana: string;
  spjLsGaji: string;
  spjLsBarjas: string;
  spjUpGuTu: string;
  totalSpj: string;
  sisaPagu: string;
  programNama: string;
  kegiatanNama: string;
  subkegiatanNama: string;
}

export interface ExcelSheetPreview {
  sheetName: string;
  totalRows: number;
  rawRows: unknown[][];
  detectedHeaderRowIndex: number;
  headers: { colIndex: number; colLetter: string; label: string }[];
  suggestedMapping: ColumnMappingConfig;
}

export interface ThresholdConfig {
  rendahMaxPercent: number; // default 50 => >0% and <50% is Rendah, >=50% is Baik
  targetSerapanPercent?: number; // default 75 => Peringatan Sistem target per kegiatan
}

export interface BackendIntegrationConfig {
  provider: StorageProviderType;
  endpointUrl: string;
  spreadsheetId: string;
  sheetName: string;
  autoSyncOnImport: boolean;
  lastSyncAt?: string;
  lastSyncMessage?: string;
}

export interface AppConfig {
  instansi: string;
  namaAplikasi: string;
  kepanjanganAplikasi: string;
  kabupaten: string;
  defaultTahun: number;
  thresholds: ThresholdConfig;
  integration: BackendIntegrationConfig;
  penandatanganNama: string;
  penandatanganNip: string;
  penandatanganJabatan: string;
}
