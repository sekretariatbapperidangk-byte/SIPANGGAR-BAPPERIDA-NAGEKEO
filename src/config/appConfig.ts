import { AppConfig, NavPageId, UserAccount, UserRole } from '../types/budget';

/**
 * 4 Nama Program Resmi BAPPERIDA Kabupaten Nagekeo sesuai Kertas Kerja Pengesahan Keuangan.
 * WAJIB menggunakan nama persis tanpa disingkat atau diubah.
 */
export const OFFICIAL_PROGRAMS: ReadonlyArray<{ kode: string; nama: string }> = [
  {
    kode: '5 01 01',
    nama: 'PROGRAM PENUNJANG URUSAN PEMERINTAHAN DAERAH KABUPATEN/KOTA',
  },
  {
    kode: '5 01 02',
    nama: 'PROGRAM PERENCANAAN, PENGENDALIAN DAN EVALUASI PEMBANGUNAN DAERAH',
  },
  {
    kode: '5 01 03',
    nama: 'PROGRAM KOORDINASI DAN SINKRONISASI PERENCANAAN PEMBANGUNAN DAERAH',
  },
  {
    kode: '5 05 02',
    nama: 'PROGRAM PENELITIAN DAN PENGEMBANGAN DAERAH',
  },
];

export const DEFAULT_APP_CONFIG: AppConfig = {
  instansi: 'BAPPERIDA Kabupaten Nagekeo',
  namaAplikasi: 'SIPANGGAR',
  kepanjanganAplikasi: 'Sistem Pemantauan Anggaran dan Realisasi',
  kabupaten: 'Kabupaten Nagekeo',
  defaultTahun: 2026,
  thresholds: {
    rendahMaxPercent: 50,
    targetSerapanPercent: 75,
  },
  integration: {
    provider: 'browser-temp',
    endpointUrl: '',
    spreadsheetId: '',
    sheetName: 'SIPANGGAR_SNAPSHOT',
    autoSyncOnImport: false,
  },
  penandatanganNama: 'HILDEGARDIS M. KASI, S.IP., MPA',
  penandatanganNip: '197607152003122012',
  penandatanganJabatan: 'Pengguna Anggaran BAPPERIDA Kab. Nagekeo',
};

export interface NavMenuItem {
  id: NavPageId;
  label: string;
  section: 'UTAMA' | 'MONITORING' | 'DATA' | 'SISTEM';
  allowedRoles: UserRole[];
  hidden?: boolean;
}

export const SIDEBAR_MENU_ITEMS: NavMenuItem[] = [
  { id: 'dashboard', label: 'Dashboard', section: 'UTAMA', allowedRoles: ['ADMIN', 'PIMPINAN'] },
  { id: 'data-anggaran', label: 'Data Anggaran', section: 'UTAMA', allowedRoles: ['ADMIN', 'PIMPINAN'] },
  { id: 'realisasi-keuangan', label: 'Realisasi Keuangan', section: 'UTAMA', allowedRoles: ['ADMIN', 'PIMPINAN'] },
  { id: 'monitoring-triwulan', label: 'Monitoring Triwulan', section: 'MONITORING', allowedRoles: ['ADMIN', 'PIMPINAN'], hidden: true },
  { id: 'monitoring-subkegiatan', label: 'Monitoring Subkegiatan', section: 'MONITORING', allowedRoles: ['ADMIN', 'PIMPINAN'] },
  { id: 'master-data', label: 'Master Data', section: 'DATA', allowedRoles: ['ADMIN', 'PIMPINAN'] },
  { id: 'import-excel', label: 'Import Data Excel', section: 'DATA', allowedRoles: ['ADMIN'] },
  { id: 'laporan', label: 'Laporan', section: 'SISTEM', allowedRoles: ['ADMIN', 'PIMPINAN'] },
  { id: 'riwayat-pembaruan', label: 'Riwayat Pembaruan', section: 'SISTEM', allowedRoles: ['ADMIN', 'PIMPINAN'] },
  { id: 'pengaturan', label: 'Pengaturan', section: 'SISTEM', allowedRoles: ['ADMIN'] },
];

/**
 * Akun akses awal untuk simulasi pratinjau aplikasi lokal.
 * Untuk implementasi produksi, hubungkan ke backend autentikasi/SSO instansi.
 */
export const INITIAL_DEMO_ACCOUNTS: UserAccount[] = [
  {
    id: 'usr-admin-01',
    username: 'admin.keuangan',
    namaLengkap: 'Ernesta Bay Wea, SE',
    jabatan: 'Admin Keuangan / Bendahara Pengeluaran',
    role: 'ADMIN',
    aktif: true,
  },
  {
    id: 'usr-pimpinan-01',
    username: 'kepala.bapperida',
    namaLengkap: 'HILDEGARDIS M. KASI, S.IP., MPA',
    jabatan: 'Kepala BAPPERIDA / Pengguna Anggaran',
    nip: '197607152003122012',
    role: 'PIMPINAN',
    aktif: true,
  },
];

export const SUMBER_DANA_STANDARD = [
  'DAU',
  'DBH',
  'PD',
  'Pajak Daerah',
  'Pghemtan Blanja',
];

export const PERIODE_OPTIONS = [
  { value: 'TAHUNAN', label: 'Kumulatif Tahunan (s.d. Akhir Tahun)' },
  { value: 'TW1', label: 'Triwulan I (Januari–Maret)' },
  { value: 'TW2', label: 'Triwulan II (April–Juni)' },
  { value: 'TW3', label: 'Triwulan III (Juli–September)' },
  { value: 'TW4', label: 'Triwulan IV (Oktober–Desember)' },
] as const;

export const FASE_PAGU_OPTIONS = [
  { value: 'PERUBAHAN', label: 'Perubahan' },
  { value: 'PERGESERAN', label: 'Pergeseran' },
  { value: 'INDUK', label: 'Induk' },
] as const;

export const REPORT_TYPES = [
  {
    id: 'ringkasan-program',
    label: 'Laporan Ringkasan Anggaran dan Realisasi per Program',
    deskripsi: 'Rekapitulasi pagu induk, pergeseran, perubahan, realisasi SPJ, sisa anggaran, dan persentase serapan pada 4 program resmi.',
  },
  {
    id: 'per-kegiatan',
    label: 'Laporan Anggaran dan Realisasi per Kegiatan',
    deskripsi: 'Rincian pagu dan serapan pada level kegiatan di bawah masing-masing program.',
  },
  {
    id: 'per-subkegiatan',
    label: 'Laporan Monitoring Subkegiatan',
    deskripsi: 'Daftar lengkap subkegiatan beserta status serapan (Belum Terealisasi, Rendah, Baik).',
  },
  {
    id: 'per-rekening',
    label: 'Laporan Rincian Rekening Belanja dan Sumber Dana',
    deskripsi: 'Rincian kode rekening belanja lengkap dengan sumber dana (DAU, DBH, PD, Pajak Daerah, Penghematan Belanja).',
  },
  {
    id: 'triwulan',
    label: 'Laporan Realisasi Anggaran per Triwulan',
    deskripsi: 'Evaluasi perkembangan realisasi per triwulan berdasarkan snapshot historis yang tersedia.',
  },
  {
    id: 'belum-rendah',
    label: 'Laporan Subkegiatan Belum Terealisasi dan Realisasi Rendah',
    deskripsi: 'Daftar prioritas subkegiatan dengan serapan 0% atau di bawah ambang batas baik untuk tindak lanjut pimpinan.',
  },
  {
    id: 'riwayat-impor',
    label: 'Laporan Riwayat Pembaruan Data Keuangan',
    deskripsi: 'Jejak audit unggahan kertas kerja Excel dan perbandingan antar-snapshot.',
  },
] as const;
