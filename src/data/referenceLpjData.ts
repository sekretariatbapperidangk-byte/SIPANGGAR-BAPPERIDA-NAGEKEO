import { OFFICIAL_PROGRAMS } from '../config/appConfig';
import { buildBudgetRecord, buildCompositeKey } from '../services/calculationService';
import { BudgetRecord, Snapshot } from '../types/budget';

export interface TreasuryReconciliationSummary {
  sp2dPenerimaan: number;
  potonganPajak: {
    ppn: number;
    pph21: number;
    pph22: number;
    pph23: number;
  };
  lainLainPenerimaan: number;
  jumlahPenerimaan: number;
  spjPengeluaran: number;
  penyetoranPajak: {
    ppn: number;
    pph21: number;
    pph22: number;
    pph23: number;
  };
  lainLainPengeluaran: number;
  jumlahPengeluaran: number;
  saldoKas: number;
  penandatanganNama: string;
  penandatanganNip: string;
  penandatanganJabatan: string;
}

export const TREASURY_RECONCILIATION_SUMMARY: TreasuryReconciliationSummary = {
  sp2dPenerimaan: 3226470508,
  potonganPajak: {
    ppn: 9241560,
    pph21: 8864885,
    pph22: 659784,
    pph23: 3061279,
  },
  lainLainPenerimaan: 11240300,
  jumlahPenerimaan: 3259538316,
  spjPengeluaran: 3226394256,
  penyetoranPajak: {
    ppn: 9241560,
    pph21: 8864885,
    pph22: 659784,
    pph23: 3061279,
  },
  lainLainPengeluaran: 11240300,
  jumlahPengeluaran: 3259462064,
  saldoKas: 76252,
  penandatanganNama: 'HILDEGARDIS M. KASI, S.IP., MPA',
  penandatanganNip: '197607152003122012',
  penandatanganJabatan: 'Pengguna Anggaran BAPPERIDA Kab. Nagekeo',
};

const PROGRAM_NAME_BY_CODE = new Map<string, string>(
  OFFICIAL_PROGRAMS.map((p) => [p.kode, p.nama])
);

type LeafTuple = [
  programKode: string,
  kegiatanKode: string,
  kegiatanNama: string,
  subkegiatanKode: string,
  subkegiatanNama: string,
  kodeRekening: string,
  uraian: string,
  sumberDana: string,
  paguInduk: number,
  paguPergeseran: number,
  paguPerubahan: number,
  totalSpj: number,
  disambiguator?: string
];

const K_201 = 'KEGIATAN PERENCANAAN, PENGANGGARAN, DAN EVALUASI KINERJA PERANGKAT DAERAH';
const K_202 = 'KEGIATAN ADMINISTRASI KEUANGAN PERANGKAT DAERAH';
const K_203 = 'KEGIATAN ADMINISTRASI BARANG MILIK DAERAH PADA PERANGKAT DAERAH';
const K_205 = 'KEGIATAN ADMINISTRASI KEPEGAWAIAN PERANGKAT DAERAH';
const K_206 = 'KEGIATAN ADMINISTRASI UMUM PERANGKAT DAERAH';
const K_207 = 'KEGIATAN PENGADAAN BARANG MILIK DAERAH PENUNJANG URUSAN PEMERINTAH DAERAH';
const K_208 = 'KEGIATAN PENYEDIAAN JASA PENUNJANG URUSAN PEMERINTAHAN DAERAH';
const K_209 = 'PEMELIHARAAN BARANG MILIK DAERAH PENUNJANG URUSAN PEMERINTAHAN DAERAH';

const K2_201 = 'KEGIATAN PENYUSUNAN PERENCANAAN DAN PENDANAAN';
const K2_202 = 'KEGIATAN ANALISIS DATA DAN INFORMASI PEMERINTAHAN DAERAH BIDANG PERENCANAAN PEMBANGUNAN';
const K2_203 = 'KEGIATAN PENGENDALIAN, EVALUASI DAN PELAPORAN BIDANG PERENCANAAN PEMBANGUNAN DAERAH';
const K2_204 = 'KEGIATAN IMPLEMENTASI SISTEM INFORMASI PEMERINTAHAN DAERAH DI BIDANG PEMBANGUNAN DAERAH';

const K3_201 = 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEMERINTAHAN DAN PEMBANGUNAN MANUSIA';
const K3_202 = 'KEGIATAN KOORDINASI PERENCANAAN BIDANG PEREKONOMIAN DAN SDA (SUMBER DAYA ALAM)';
const K3_203 = 'KEGIATAN KOORDINASI PERENCANAAN BIDANG INFRASTRUKTUR DAN KEWILAYAHAN';

const K4_203 = 'KEGIATAN PENELITIAN DAN PENGEMBANGAN BIDANG EKONOMI DAN PEMBANGUNAN';

const RAW_LPJ_ROWS: LeafTuple[] = [
  // 5 01 01 - 2 01
  ['5 01 01', '5 01 01 2 01', K_201, '5 01 01 2 01 01', 'Sub Kegiatan Penyusunan Dokumen Perencanaan Perangkat Daerah', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DBH', 860950, 860950, 860950, 0],
  ['5 01 01', '5 01 01 2 01', K_201, '5 01 01 2 01 01', 'Sub Kegiatan Penyusunan Dokumen Perencanaan Perangkat Daerah', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor-Kertas dan cover', 'DBH', 933175, 933175, 933175, 933175],
  ['5 01 01', '5 01 01 2 01', K_201, '5 01 01 2 01 01', 'Sub Kegiatan Penyusunan Dokumen Perencanaan Perangkat Daerah', '5 1 02 01 01 0026', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan cetak', 'DBH', 1700000, 1700000, 1700000, 1700000],
  ['5 01 01', '5 01 01 2 01', K_201, '5 01 01 2 01 01', 'Sub Kegiatan Penyusunan Dokumen Perencanaan Perangkat Daerah', '5 1 02 01 01 0029', 'Belanja Alat/Bahan untuk Kegiatan Kantor-Bahan Komputer', 'DBH', 1689000, 1689000, 1689000, 1689000],
  ['5 01 01', '5 01 01 2 01', K_201, '5 01 01 2 01 01', 'Sub Kegiatan Penyusunan Dokumen Perencanaan Perangkat Daerah', '5 1 02 02 01 0071', 'Belanja Lembur', 'DBH', 6300000, 6300000, 9810000, 9804000],
  ['5 01 01', '5 01 01 2 01', K_201, '5 01 01 2 01 01', 'Sub Kegiatan Penyusunan Dokumen Perencanaan Perangkat Daerah', '5 1 02 02 01 0071', 'Belanja Lembur', 'DAU', 0, 0, 9990000, 4152000],

  ['5 01 01', '5 01 01 2 01', K_201, '5 01 01 2 01 02', 'Sub Kegiatan Koordinasi dan Penyusunan Dokumen RKA-SKPD', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor-Kertas dan cover', 'DBH', 727075, 727075, 727075, 727075],
  ['5 01 01', '5 01 01 2 01', K_201, '5 01 01 2 01 02', 'Sub Kegiatan Koordinasi dan Penyusunan Dokumen RKA-SKPD', '5 1 02 01 01 0026', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan cetak', 'DBH', 7477875, 7477875, 5000000, 4900000],
  ['5 01 01', '5 01 01 2 01', K_201, '5 01 01 2 01 02', 'Sub Kegiatan Koordinasi dan Penyusunan Dokumen RKA-SKPD', '5 1 02 02 01 0071', 'Belanja Lembur', 'PD', 9900000, 9900000, 9900000, 9894000],

  ['5 01 01', '5 01 01 2 01', K_201, '5 01 01 2 01 06', 'Sub Kegiatan Koordinasi dan Penyusunan Laporan Capaian Kinerja dan Ikhtisar Realisasi Kinerja SKPD', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', '-', 630164, 0, 0, 0],
  ['5 01 01', '5 01 01 2 01', K_201, '5 01 01 2 01 06', 'Sub Kegiatan Koordinasi dan Penyusunan Laporan Capaian Kinerja dan Ikhtisar Realisasi Kinerja SKPD', '5 1 02 01 01 0026', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan cetak', 'DBH', 277125, 277125, 277125, 277125],
  ['5 01 01', '5 01 01 2 01', K_201, '5 01 01 2 01 06', 'Sub Kegiatan Koordinasi dan Penyusunan Laporan Capaian Kinerja dan Ikhtisar Realisasi Kinerja SKPD', '5 1 02 01 01 0026', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan cetak', 'PD', 1183633, 1183375, 1183375, 1183375],
  ['5 01 01', '5 01 01 2 01', K_201, '5 01 01 2 01 06', 'Sub Kegiatan Koordinasi dan Penyusunan Laporan Capaian Kinerja dan Ikhtisar Realisasi Kinerja SKPD', '5 1 02 02 01 0071', 'Belanja Lembur', 'PD', 8280000, 3996000, 3996000, 3990000],

  ['5 01 01', '5 01 01 2 01', K_201, '5 01 01 2 01 07', 'Sub Kegiatan Evaluasi Kinerja Perangkat Daerah', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DAU', 645070, 645070, 645070, 0],

  // 5 01 01 - 2 02
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 01', 'Sub Kegiatan Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 01 0001', 'Belanja Gaji Pokok PNS', 'DAU', 1689261000, 1660159052, 1584719110, 1471674540],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 01', 'Sub Kegiatan Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 01 0002', 'Belanja Gaji Pokok PPPK', 'DAU', 219928000, 219928000, 219536781, 200642491],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 01', 'Sub Kegiatan Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 02 0001', 'Belanja Tunjangan Keluarga PNS', 'DAU', 105119000, 105119000, 99117830, 93246934],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 01', 'Sub Kegiatan Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 02 0002', 'Belanja Tunjangan Keluarga PPPK', 'DAU', 11034000, 11034000, 11171106, 10212960],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 01', 'Sub Kegiatan Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 03 0001', 'Belanja Tunjangan Jabatan PNS', 'DAU', 68019000, 94710000, 94075280, 84940000],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 01', 'Sub Kegiatan Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 04 0001', 'Belanja Tunjangan Fungsional PNS', 'DAU', 138478000, 139300000, 113832250, 107450000],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 01', 'Sub Kegiatan Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 04 0002', 'Belanja Tunjangan Fungsional PPPK', 'DAU', 30996000, 30996000, 30693600, 28080000],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 01', 'Sub Kegiatan Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 05 0001', 'Belanja Tunjangan Fungsional Umum PNS', 'DAU', 69024000, 69024000, 55205850, 51245000, 'PNS'],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 01', 'Sub Kegiatan Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 05 0001', 'Belanja Tunjangan Fungsional Umum PPPK', 'DAU', 2583000, 2583000, 2390330, 2175000, 'PPPK'],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 01', 'Sub Kegiatan Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 06 0001', 'Belanja Tunjangan Beras PNS', 'DAU', 82099000, 82099000, 76814080, 71406120],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 01', 'Sub Kegiatan Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 06 0002', 'Belanja Tunjangan Beras PPPK', 'DAU', 9354000, 9354000, 9194415, 8696435],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 01', 'Sub Kegiatan Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 07 0001', 'Belanja Tunjangan PPh/Tunjangan Khusus PNS', 'DAU', 3945000, 5533948, 12466632, 4504715],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 01', 'Sub Kegiatan Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 07 0002', 'Belanja Tunjangan PPh/Tunjangan Khusus PPPK', 'DAU', 0, 0, 285000, 0],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 01', 'Sub Kegiatan Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 08 0001', 'Belanja Tunjangan Pembulatan Gaji PNS', 'DAU', 22000, 22000, 19924, 18219],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 01', 'Sub Kegiatan Penyediaan Gaji dan Tunjangan ASN', '5 1 01 01 08 0002', 'Belanja Tunjangan Pembulatan Gaji PPPK', 'DAU', 4000, 4000, 1581, 1472],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 01', 'Sub Kegiatan Penyediaan Gaji dan Tunjangan ASN', '5 1 01 02 01 0001', 'Tambahan Penghasilan berdasarkan Beban Kerja PNS', 'DAU', 358540175, 358540175, 358540175, 172781769],

  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 02', 'Sub Kegiatan Penyediaan Administrasi Pelaksanaan Tugas ASN', '5 1 01 03 07 0001', 'Belanja Honorarium Penanggungjawaban Pengelola Keuangan', 'DAU', 31536000, 31536000, 31536000, 24528000],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 02', 'Sub Kegiatan Penyediaan Administrasi Pelaksanaan Tugas ASN', '5 1 01 03 07 0001', 'Belanja Honorarium Penanggungjawaban Pengelola Keuangan', 'PD', 11052000, 11052000, 11052000, 0],

  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 03', 'Sub Kegiatan Pelaksanaan Penatausahaan dan Pengujian/Verifikasi Keuangan SKPD', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DBH', 570540, 570540, 570540, 0],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 03', 'Sub Kegiatan Pelaksanaan Penatausahaan dan Pengujian/Verifikasi Keuangan SKPD', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor-Kertas dan cover', 'DBH', 727075, 727075, 727075, 727075],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 03', 'Sub Kegiatan Pelaksanaan Penatausahaan dan Pengujian/Verifikasi Keuangan SKPD', '5 1 02 01 01 0026', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan Cetak', 'DBH', 5037500, 5037500, 5037500, 2292000],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 03', 'Sub Kegiatan Pelaksanaan Penatausahaan dan Pengujian/Verifikasi Keuangan SKPD', '5 1 02 01 01 0029', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan komputer', 'PD', 154000, 154000, 154000, 4000],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 03', 'Sub Kegiatan Pelaksanaan Penatausahaan dan Pengujian/Verifikasi Keuangan SKPD', '5 1 02 01 01 0029', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan komputer', 'DBH', 285000, 285000, 285000, 285000],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 03', 'Sub Kegiatan Pelaksanaan Penatausahaan dan Pengujian/Verifikasi Keuangan SKPD', '5 1 02 02 01 0071', 'Belanja Lembur', 'DAU', 4860000, 4860000, 15360000, 10443480],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 03', 'Sub Kegiatan Pelaksanaan Penatausahaan dan Pengujian/Verifikasi Keuangan SKPD', '5 1 02 02 01 0071', 'Belanja Lembur', 'PD', 7200000, 2700000, 3690000, 2700000],

  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 05', 'Sub Kegiatan Koordinasi dan Penyusunan Laporan Keuangan Akhir Tahun SKPD', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DBH', 386016, 386016, 386016, 0],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 05', 'Sub Kegiatan Koordinasi dan Penyusunan Laporan Keuangan Akhir Tahun SKPD', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor-Kertas dan cover', 'DBH', 652080, 652080, 652080, 652080],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 05', 'Sub Kegiatan Koordinasi dan Penyusunan Laporan Keuangan Akhir Tahun SKPD', '5 1 02 01 01 0026', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan cetak', 'DBH', 4689072, 4689072, 4689072, 4659500],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 05', 'Sub Kegiatan Koordinasi dan Penyusunan Laporan Keuangan Akhir Tahun SKPD', '5 1 02 01 01 0029', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan komputer', 'DBH', 1235000, 1235000, 1235000, 1235000],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 05', 'Sub Kegiatan Koordinasi dan Penyusunan Laporan Keuangan Akhir Tahun SKPD', '5 1 02 02 01 0071', 'Belanja Lembur', 'DBH', 3600000, 3600000, 3600000, 3597900],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 05', 'Sub Kegiatan Koordinasi dan Penyusunan Laporan Keuangan Akhir Tahun SKPD', '5 1 02 02 01 0071', 'Belanja Lembur', 'PD', 9000000, 9000000, 9000000, 9000000],

  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 07', 'Sub Kegiatan Koordinasi dan Penyusunan Laporan Keuangan Bulanan/Triwulanan/Semesteran SKPD', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DBH', 554934, 554934, 554934, 550780],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 07', 'Sub Kegiatan Koordinasi dan Penyusunan Laporan Keuangan Bulanan/Triwulanan/Semesteran SKPD', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor-Kertas dan cover', 'DBH', 795775, 795775, 795775, 795775],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 07', 'Sub Kegiatan Koordinasi dan Penyusunan Laporan Keuangan Bulanan/Triwulanan/Semesteran SKPD', '5 1 02 01 01 0026', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan cetak', 'DBH', 3187244, 3187244, 3187244, 3187244],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 07', 'Sub Kegiatan Koordinasi dan Penyusunan Laporan Keuangan Bulanan/Triwulanan/Semesteran SKPD', '5 1 02 02 01 0071', 'Belanja Lembur', 'DAU', 4500000, 4500000, 4500000, 3853800],

  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 08', 'Sub Kegiatan Penyusunan Pelaporan dan Analisis Prognosis Realisasi Anggaran', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DAU', 310456, 310456, 310456, 0],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 08', 'Sub Kegiatan Penyusunan Pelaporan dan Analisis Prognosis Realisasi Anggaran', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor-Kertas dan Cover', 'DAU', 867915, 867915, 867915, 0],
  ['5 01 01', '5 01 01 2 02', K_202, '5 01 01 2 02 08', 'Sub Kegiatan Penyusunan Pelaporan dan Analisis Prognosis Realisasi Anggaran', '5 1 02 01 01 0026', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan Cetak', 'DAU', 4041670, 4041670, 0, 0],

  // 5 01 01 - 2 03
  ['5 01 01', '5 01 01 2 03', K_203, '5 01 01 2 03 01', 'Sub Kegiatan Penyusunan Perencanaan Kebutuhan Barang Milik Daerah SKPD', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DBH', 316932, 316932, 316932, 187500],
  ['5 01 01', '5 01 01 2 03', K_203, '5 01 01 2 03 01', 'Sub Kegiatan Penyusunan Perencanaan Kebutuhan Barang Milik Daerah SKPD', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor-Kertas dan Cover', 'DBH', 727075, 727075, 727075, 659520],
  ['5 01 01', '5 01 01 2 03', K_203, '5 01 01 2 03 01', 'Sub Kegiatan Penyusunan Perencanaan Kebutuhan Barang Milik Daerah SKPD', '5 1 02 01 01 0026', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan Cetak', 'DBH', 960000, 960000, 960000, 960000],
  ['5 01 01', '5 01 01 2 03', K_203, '5 01 01 2 03 01', 'Sub Kegiatan Penyusunan Perencanaan Kebutuhan Barang Milik Daerah SKPD', '5 1 02 02 01 0071', 'Belanja Lembur', 'DAU', 0, 0, 3090000, 0],
  ['5 01 01', '5 01 01 2 03', K_203, '5 01 01 2 03 01', 'Sub Kegiatan Penyusunan Perencanaan Kebutuhan Barang Milik Daerah SKPD', '5 1 02 02 01 0071', 'Belanja Lembur', 'DBH', 0, 0, 90000, 0],

  ['5 01 01', '5 01 01 2 03', K_203, '5 01 01 2 03 05', 'Sub Kegiatan Rekonsiliasi dan Penyusunan Laporan Barang Milik Daerah SKPD', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DAU', 754035, 754035, 754035, 718608],
  ['5 01 01', '5 01 01 2 03', K_203, '5 01 01 2 03 05', 'Sub Kegiatan Rekonsiliasi dan Penyusunan Laporan Barang Milik Daerah SKPD', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor-Kertas dan Cover', 'DAU', 727075, 727075, 727075, 727075],
  ['5 01 01', '5 01 01 2 03', K_203, '5 01 01 2 03 05', 'Sub Kegiatan Rekonsiliasi dan Penyusunan Laporan Barang Milik Daerah SKPD', '5 1 02 01 01 0026', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan Cetak', 'DAU', 3085727, 3085727, 3085727, 3085500],
  ['5 01 01', '5 01 01 2 03', K_203, '5 01 01 2 03 05', 'Sub Kegiatan Rekonsiliasi dan Penyusunan Laporan Barang Milik Daerah SKPD', '5 1 02 01 01 0029', 'Belanja Alat/Bahan untuk Kegiatan Kantor-Bahan Komputer', 'DAU', 1580250, 1580250, 1580250, 1580250],

  ['5 01 01', '5 01 01 2 03', K_203, '5 01 01 2 03 06', 'Sub Kegiatan Penatausahaan Barang Milik Daerah pada SKPD', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DAU', 636845, 636845, 636845, 332500],
  ['5 01 01', '5 01 01 2 03', K_203, '5 01 01 2 03 06', 'Sub Kegiatan Penatausahaan Barang Milik Daerah pada SKPD', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor-Kertas dan Cover', 'DBH', 727075, 727075, 727075, 727075],
  ['5 01 01', '5 01 01 2 03', K_203, '5 01 01 2 03 06', 'Sub Kegiatan Penatausahaan Barang Milik Daerah pada SKPD', '5 1 02 01 01 0026', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan Cetak', 'DAU', 561000, 561000, 561000, 561000],
  ['5 01 01', '5 01 01 2 03', K_203, '5 01 01 2 03 06', 'Sub Kegiatan Penatausahaan Barang Milik Daerah pada SKPD', '5 1 02 01 01 0029', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan komputer', 'DBH', 1807500, 1807500, 1807500, 1806000],
  ['5 01 01', '5 01 01 2 03', K_203, '5 01 01 2 03 06', 'Sub Kegiatan Penatausahaan Barang Milik Daerah pada SKPD', '5 1 01 03 08 0006', 'Belanja Jasa Pengelolaan BMD yang Menghasilkan Pendapatan', 'DAU', 2000000, 2000000, 2000000, 2000000],
  ['5 01 01', '5 01 01 2 03', K_203, '5 01 01 2 03 06', 'Sub Kegiatan Penatausahaan Barang Milik Daerah pada SKPD', '5 1 01 03 08 0006', 'Belanja Jasa Pengelolaan BMD yang Menghasilkan Pendapatan', 'PD', 2800000, 2800000, 2800000, 800000],

  // 5 01 01 - 2 05
  ['5 01 01', '5 01 01 2 05', K_205, '5 01 01 2 05 03', 'Sub Kegiatan Pendataan dan Pengolahan Administrasi Kepegawaian', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DAU', 801325, 801325, 801325, 801325],
  ['5 01 01', '5 01 01 2 05', K_205, '5 01 01 2 05 03', 'Sub Kegiatan Pendataan dan Pengolahan Administrasi Kepegawaian', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DBH', 303260, 303260, 303260, 66820],
  ['5 01 01', '5 01 01 2 05', K_205, '5 01 01 2 05 03', 'Sub Kegiatan Pendataan dan Pengolahan Administrasi Kepegawaian', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor-Kertas dan Cover', 'DAU', 148850, 148850, 148850, 148850],
  ['5 01 01', '5 01 01 2 05', K_205, '5 01 01 2 05 03', 'Sub Kegiatan Pendataan dan Pengolahan Administrasi Kepegawaian', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor-Kertas dan Cover', 'DBH', 709330, 709330, 709330, 460936],
  ['5 01 01', '5 01 01 2 05', K_205, '5 01 01 2 05 03', 'Sub Kegiatan Pendataan dan Pengolahan Administrasi Kepegawaian', '5 1 02 01 01 0029', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan komputer', 'DBH', 1567500, 1567500, 0, 0],

  // 5 01 01 - 2 06
  ['5 01 01', '5 01 01 2 06', K_206, '5 01 01 2 06 01', 'Sub Kegiatan Penyediaan Komponen Instalasi Listrik/Penerangan Bangunan Kantor', '5 1 02 01 01 0031', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Listrik', 'DBH', 2814065, 2814065, 2814065, 2219000],

  ['5 01 01', '5 01 01 2 06', K_206, '5 01 01 2 06 04', 'Sub Kegiatan Penyediaan Bahan Logistik Kantor', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DBH', 3380472, 3380472, 3380472, 3380472],
  ['5 01 01', '5 01 01 2 06', K_206, '5 01 01 2 06 04', 'Sub Kegiatan Penyediaan Bahan Logistik Kantor', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'PD', 4995982, 4995982, 4995982, 2604546],
  ['5 01 01', '5 01 01 2 06', K_206, '5 01 01 2 06 04', 'Sub Kegiatan Penyediaan Bahan Logistik Kantor', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DAU', 0, 0, 955525, 0],
  ['5 01 01', '5 01 01 2 06', K_206, '5 01 01 2 06 04', 'Sub Kegiatan Penyediaan Bahan Logistik Kantor', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor-Kertas dan Cover', 'DBH', 4820450, 4820450, 4820450, 4775067],
  ['5 01 01', '5 01 01 2 06', K_206, '5 01 01 2 06 04', 'Sub Kegiatan Penyediaan Bahan Logistik Kantor', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor-Kertas dan Cover', 'PD', 6766950, 6702208, 6702208, 6702208],
  ['5 01 01', '5 01 01 2 06', K_206, '5 01 01 2 06 04', 'Sub Kegiatan Penyediaan Bahan Logistik Kantor', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor-Kertas dan Cover', 'DAU', 0, 0, 5453640, 0],
  ['5 01 01', '5 01 01 2 06', K_206, '5 01 01 2 06 04', 'Sub Kegiatan Penyediaan Bahan Logistik Kantor', '5 1 02 01 01 0029', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan komputer', 'DAU', 1095000, 1095000, 4670000, 1095000],
  ['5 01 01', '5 01 01 2 06', K_206, '5 01 01 2 06 04', 'Sub Kegiatan Penyediaan Bahan Logistik Kantor', '5 1 02 01 01 0029', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan komputer', 'DBH', 730000, 730000, 730000, 730000],
  ['5 01 01', '5 01 01 2 06', K_206, '5 01 01 2 06 04', 'Sub Kegiatan Penyediaan Bahan Logistik Kantor', '5 1 02 01 01 0029', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan komputer', 'PD', 7450000, 7450000, 7450000, 7450000],

  ['5 01 01', '5 01 01 2 06', K_206, '5 01 01 2 06 05', 'Sub Kegiatan Penyediaan Bahan Cetakan dan Penggandaan', '5 1 02 01 01 0026', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan cetak', 'DAU', 25377, 25377, 6627255, 1702870],
  ['5 01 01', '5 01 01 2 06', K_206, '5 01 01 2 06 05', 'Sub Kegiatan Penyediaan Bahan Cetakan dan Penggandaan', '5 1 02 01 01 0026', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan cetak', 'DBH', 14149684, 14149684, 12718434, 11974572],

  ['5 01 01', '5 01 01 2 06', K_206, '5 01 01 2 06 08', 'Sub Kegiatan Fasilitasi Kunjungan Tamu', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 10140000, 10140000, 21383250, 16540000],
  ['5 01 01', '5 01 01 2 06', K_206, '5 01 01 2 06 08', 'Sub Kegiatan Fasilitasi Kunjungan Tamu', '5 1 02 01 01 0053', 'Belanja Makanan dan Minuman Rapat', 'PD', 25740000, 25740000, 25740000, 25695000],
  ['5 01 01', '5 01 01 2 06', K_206, '5 01 01 2 06 08', 'Sub Kegiatan Fasilitasi Kunjungan Tamu', '5 1 02 01 01 0053', 'Belanja Makanan dan Minuman Rapat', 'DAU', 0, 0, 13768750, 0],

  ['5 01 01', '5 01 01 2 06', K_206, '5 01 01 2 06 09', 'Sub Kegiatan Penyelenggaraan Rapat Koordinasi dan Konsultasi SKPD', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Dalam Kota', 'DBH', 940000, 620000, 8250000, 6200000, 'Dalam Kota'],
  ['5 01 01', '5 01 01 2 06', K_206, '5 01 01 2 06 09', 'Sub Kegiatan Penyelenggaraan Rapat Koordinasi dan Konsultasi SKPD', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Dalam Kota', 'PD', 8930000, 9250000, 150000, 0],
  ['5 01 01', '5 01 01 2 06', K_206, '5 01 01 2 06 09', 'Sub Kegiatan Penyelenggaraan Rapat Koordinasi dan Konsultasi SKPD', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Biasa', 'DBH', 25097000, 596000, 26792000, 13550100, 'Biasa'],
  ['5 01 01', '5 01 01 2 06', K_206, '5 01 01 2 06 09', 'Sub Kegiatan Penyelenggaraan Rapat Koordinasi dan Konsultasi SKPD', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Biasa', 'Pajak Daerah', 114002000, 100921000, 87721000, 79958455],
  ['5 01 01', '5 01 01 2 06', K_206, '5 01 01 2 06 09', 'Sub Kegiatan Penyelenggaraan Rapat Koordinasi dan Konsultasi SKPD', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Biasa', 'Pghemtan Blanja', 0, 0, 68600000, 16701100],
  ['5 01 01', '5 01 01 2 06', K_206, '5 01 01 2 06 09', 'Sub Kegiatan Penyelenggaraan Rapat Koordinasi dan Konsultasi SKPD', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Biasa', 'DAU', 0, 0, 45058548, 21302032],

  // 5 01 01 - 2 07
  ['5 01 01', '5 01 01 2 07', K_207, '5 01 01 2 07 06', 'Sub Kegiatan Pengadaan Peralatan dan Mesin Lainnya', '5 1 02 10 01 0002', 'Belanja Modal Personal Computer', 'DAU', 0, 0, 36436347, 0],
  ['5 01 01', '5 01 01 2 07', K_207, '5 01 01 2 07 06', 'Sub Kegiatan Pengadaan Peralatan dan Mesin Lainnya', '5 1 02 10 01 0002', 'Belanja Modal Personal Computer', 'DBH', 0, 0, 15000000, 0],
  ['5 01 01', '5 01 01 2 07', K_207, '5 01 01 2 07 06', 'Sub Kegiatan Pengadaan Peralatan dan Mesin Lainnya', '5 1 02 02 01 0003', 'Belanja Modal Komputer Unit Lainnya', 'DAU', 0, 0, 3500000, 0],
  ['5 01 01', '5 01 01 2 07', K_207, '5 01 01 2 07 06', 'Sub Kegiatan Pengadaan Peralatan dan Mesin Lainnya', '5 1 02 02 01 0003', 'Belanja Modal Komputer Unit Lainnya', 'DBH', 0, 0, 2236000, 0],

  // 5 01 01 - 2 08
  ['5 01 01', '5 01 01 2 08', K_208, '5 01 01 2 08 02', 'Sub Kegiatan Penyediaan Jasa Komunikasi, Sumber Daya Air dan Listrik', '5 1 02 02 01 0061', 'Belanja Tagihan Listrik', 'DAU', 14220875, 14220875, 14220875, 14220875],
  ['5 01 01', '5 01 01 2 08', K_208, '5 01 01 2 08 02', 'Sub Kegiatan Penyediaan Jasa Komunikasi, Sumber Daya Air dan Listrik', '5 1 02 02 01 0061', 'Belanja Tagihan Listrik', 'PD', 20400000, 20400000, 28403755, 9828125],
  ['5 01 01', '5 01 01 2 08', K_208, '5 01 01 2 08 02', 'Sub Kegiatan Penyediaan Jasa Komunikasi, Sumber Daya Air dan Listrik', '5 1 02 02 01 0063', 'Belanja Kawat/Faksimili/Internet/TV Berlangganan', 'DAU', 13965000, 11775000, 10680000, 6656500],
  ['5 01 01', '5 01 01 2 08', K_208, '5 01 01 2 08 02', 'Sub Kegiatan Penyediaan Jasa Komunikasi, Sumber Daya Air dan Listrik', '5 1 02 02 01 0063', 'Belanja Kawat/Faksimili/Internet/TV Berlangganan', 'PD', 3780000, 3780000, 3780000, 3692500],

  ['5 01 01', '5 01 01 2 08', K_208, '5 01 01 2 08 04', 'Sub Kegiatan Penyediaan Jasa Pelayanan Umum Kantor', '5 1 02 01 01 0030', 'Belanja Alat/Bahan untuk Kegiatan Kantor-Perabot Kantor', 'DAU', 143125, 143125, 143125, 0],
  ['5 01 01', '5 01 01 2 08', K_208, '5 01 01 2 08 04', 'Sub Kegiatan Penyediaan Jasa Pelayanan Umum Kantor', '5 1 02 01 01 0030', 'Belanja Alat/Bahan untuk Kegiatan Kantor-Perabot Kantor', 'PD', 14369435, 14369435, 14369435, 11138500],
  ['5 01 01', '5 01 01 2 08', K_208, '5 01 01 2 08 04', 'Sub Kegiatan Penyediaan Jasa Pelayanan Umum Kantor', '5 1 02 01 01 0043', 'Belanja Natura dan Pakan Natura', 'PD', 800000, 800000, 800000, 56000],
  ['5 01 01', '5 01 01 2 08', K_208, '5 01 01 2 08 04', 'Sub Kegiatan Penyediaan Jasa Pelayanan Umum Kantor', '5 1 02 02 01 0030', 'Belanja Jasa Tenaga Kebersihan', 'DAU', 32000000, 32000000, 32000000, 30000000],
  ['5 01 01', '5 01 01 2 08', K_208, '5 01 01 2 08 04', 'Sub Kegiatan Penyediaan Jasa Pelayanan Umum Kantor', '5 1 02 02 01 0030', 'Belanja Jasa Tenaga Kebersihan', 'PD', 24000000, 24000000, 24000000, 24000000],
  ['5 01 01', '5 01 01 2 08', K_208, '5 01 01 2 08 04', 'Sub Kegiatan Penyediaan Jasa Pelayanan Umum Kantor', '5 1 02 02 01 0030', 'Belanja Jasa Tenaga Kebersihan', 'Pghemtan Blanja', 0, 0, 16000000, 0],
  ['5 01 01', '5 01 01 2 08', K_208, '5 01 01 2 08 04', 'Sub Kegiatan Penyediaan Jasa Pelayanan Umum Kantor', '5 1 02 02 01 0031', 'Belanja Jasa Tenaga Keamanan', 'DAU', 18000000, 18000000, 18000000, 18000000],
  ['5 01 01', '5 01 01 2 08', K_208, '5 01 01 2 08 04', 'Sub Kegiatan Penyediaan Jasa Pelayanan Umum Kantor', '5 1 02 02 01 0033', 'Belanja Jasa Tenaga Supir', 'DAU', 18000000, 18000000, 18000000, 11250000],
  ['5 01 01', '5 01 01 2 08', K_208, '5 01 01 2 08 04', 'Sub Kegiatan Penyediaan Jasa Pelayanan Umum Kantor', '5 1 02 02 01 0033', 'Belanja Jasa Tenaga Supir', 'PD', 9000000, 9000000, 4500000, 4500000],
  ['5 01 01', '5 01 01 2 08', K_208, '5 01 01 2 08 04', 'Sub Kegiatan Penyediaan Jasa Pelayanan Umum Kantor', '5 1 02 02 01 0088', 'Belanja Jasa PPPK Paruh Waktu operator layanan operasional', 'DAU', 9000000, 9000000, 13000000, 9000000],

  // 5 01 01 - 2 09
  ['5 01 01', '5 01 01 2 09', K_209, '5 01 01 2 09 01', 'Penyediaan Jasa Pemeliharaan, Biaya Pemeliharaan, dan Pajak Kendaraan Perorangan Dinas atau Kendaraan Dinas Jabatan', '5 1 02 01 01 0035', 'Belanja Pemeliharaan Alat Angkutan-Alat Angkutan Darat Bermotor-Kendaraan Dinas Bermotor Perorangan', 'DAU', 15000000, 15000000, 15000000, 14925000],
  ['5 01 01', '5 01 01 2 09', K_209, '5 01 01 2 09 01', 'Penyediaan Jasa Pemeliharaan, Biaya Pemeliharaan, dan Pajak Kendaraan Perorangan Dinas atau Kendaraan Dinas Jabatan', '5 1 02 01 01 0035', 'Belanja Pemeliharaan Alat Angkutan-Alat Angkutan Darat Bermotor-Kendaraan Dinas Bermotor Perorangan', 'PD', 25000000, 25000000, 25000000, 25000000],
  ['5 01 01', '5 01 01 2 09', K_209, '5 01 01 2 09 01', 'Penyediaan Jasa Pemeliharaan, Biaya Pemeliharaan, dan Pajak Kendaraan Perorangan Dinas atau Kendaraan Dinas Jabatan', '5 1 02 01 01 0035', 'Belanja Pemeliharaan Alat Angkutan-Alat Angkutan Darat Bermotor-Kendaraan Dinas Bermotor Perorangan', 'Pghemtan Blanja', 0, 0, 25000000, 11825000],

  ['5 01 01', '5 01 01 2 09', K_209, '5 01 01 2 09 02', 'Sub Kegiatan Penyediaan Jasa Pemeliharaan, Biaya Pemeliharaan, Pajak dan Perizinan Kendaraan Dinas Operasional atau Lapangan', '5 1 02 01 01 0004', 'Belanja Bahan Bakar dan Pelumas', 'DAU', 7125000, 7125000, 11540005, 9067102],
  ['5 01 01', '5 01 01 2 09', K_209, '5 01 01 2 09 02', 'Sub Kegiatan Penyediaan Jasa Pemeliharaan, Biaya Pemeliharaan, Pajak dan Perizinan Kendaraan Dinas Operasional atau Lapangan', '5 1 02 01 01 0004', 'Belanja Bahan Bakar dan Pelumas', 'PD', 4050000, 4050000, 18206245, 10134000],
  ['5 01 01', '5 01 01 2 09', K_209, '5 01 01 2 09 02', 'Sub Kegiatan Penyediaan Jasa Pemeliharaan, Biaya Pemeliharaan, Pajak dan Perizinan Kendaraan Dinas Operasional atau Lapangan', '5 1 02 01 01 0004', 'Belanja Bahan Bakar dan Pelumas', 'Pghemtan Blanja', 0, 0, 1995452, 0],
  ['5 01 01', '5 01 01 2 09', K_209, '5 01 01 2 09 02', 'Sub Kegiatan Penyediaan Jasa Pemeliharaan, Biaya Pemeliharaan, Pajak dan Perizinan Kendaraan Dinas Operasional atau Lapangan', '5 1 02 02 01 0067', 'Belanja Pembayaran Pajak, Bea, dan Perizinan', 'DAU', 2231405, 2231405, 2231405, 2221874],
  ['5 01 01', '5 01 01 2 09', K_209, '5 01 01 2 09 02', 'Sub Kegiatan Penyediaan Jasa Pemeliharaan, Biaya Pemeliharaan, Pajak dan Perizinan Kendaraan Dinas Operasional atau Lapangan', '5 1 02 02 01 0067', 'Belanja Pembayaran Pajak, Bea, dan Perizinan', 'PD', 0, 0, 3141500, 0],

  ['5 01 01', '5 01 01 2 09', K_209, '5 01 01 2 09 06', 'Sub Kegiatan Pemeliharaan Peralatan dan Mesin Lainnya', '5 1 02 03 02 0121', 'Belanja Pemeliharaan Alat Kantor dan Rumah Tangga-Alat Rumah Tangga-Alat Pendingin', 'DAU', 1554000, 1554000, 3384000, 0],
  ['5 01 01', '5 01 01 2 09', K_209, '5 01 01 2 09 06', 'Sub Kegiatan Pemeliharaan Peralatan dan Mesin Lainnya', '5 1 02 03 02 0121', 'Belanja Pemeliharaan Alat Kantor dan Rumah Tangga-Alat Rumah Tangga-Alat Pendingin', 'PD', 6100000, 3050000, 3050000, 0],
  ['5 01 01', '5 01 01 2 09', K_209, '5 01 01 2 09 06', 'Sub Kegiatan Pemeliharaan Peralatan dan Mesin Lainnya', '5 1 02 03 02 0405', 'Belanja Pemeliharaan Komputer-Komputer Unit-Personal Komputer', 'DAU', 3650000, 3650000, 3650000, 3050000],
  ['5 01 01', '5 01 01 2 09', K_209, '5 01 01 2 09 06', 'Sub Kegiatan Pemeliharaan Peralatan dan Mesin Lainnya', '5 1 02 03 02 0405', 'Belanja Pemeliharaan Komputer-Komputer Unit-Personal Komputer', 'PD', 0, 0, 3650000, 1300000],
  ['5 01 01', '5 01 01 2 09', K_209, '5 01 01 2 09 06', 'Sub Kegiatan Pemeliharaan Peralatan dan Mesin Lainnya', '5 1 02 03 02 0409', 'Belanja Pemeliharaan Komputer-Peralatan Komputer-Peralatan Personal Komputer', 'DAU', 4000000, 4000000, 7000000, 4000000],
  ['5 01 01', '5 01 01 2 09', K_209, '5 01 01 2 09 06', 'Sub Kegiatan Pemeliharaan Peralatan dan Mesin Lainnya', '5 1 02 03 02 0409', 'Belanja Pemeliharaan Komputer-Peralatan Komputer-Peralatan Personal Komputer', 'PD', 5000000, 2000000, 2000000, 1650000],

  // 5 01 02 - 2 01
  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 01', 'Sub Kegiatan Analisis Kondisi Daerah, Permasalahan, dan Isu Strategi Pembangunan Daerah', '5 1 02 01 01 0026', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Bahan Cetak', 'DBH', 432000, 432000, 432000, 0],
  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 01', 'Sub Kegiatan Analisis Kondisi Daerah, Permasalahan, dan Isu Strategi Pembangunan Daerah', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 4440000, 4440000, 4440000, 4440000],

  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 02', 'Sub Kegiatan Koordinasi Penelaahan Dokumen Perencanaan Pembangunan Daerah Dengan Dokumen Kebijakan Lainnya', '5 1 02 01 01 0026', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Bahan Cetak', 'DBH', 432000, 432000, 432000, 0],
  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 02', 'Sub Kegiatan Koordinasi Penelaahan Dokumen Perencanaan Pembangunan Daerah Dengan Dokumen Kebijakan Lainnya', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 4440000, 4440000, 4440000, 4125000],

  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 03', 'Sub Kegiatan Pelaksanaan Konsultasi Publik', '5 1 02 01 01 0026', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Bahan Cetak', 'DBH', 432000, 432000, 432000, 272700],
  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 03', 'Sub Kegiatan Pelaksanaan Konsultasi Publik', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 5920000, 5920000, 5920000, 5920000],
  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 03', 'Sub Kegiatan Pelaksanaan Konsultasi Publik', '5 1 02 02 01 0003', 'Honorarium Narasumber atau Pembahas,Moderator,Pembawa Acara & Panitia', 'DBH', 1700000, 1700000, 850000, 850000],

  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 04', 'Sub Kegiatan Koordinasi Pelaksanaan Forum Perangkat Daerah/Lintas Perangkat Daerah', '5 1 02 01 01 0026', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Bahan Cetak', 'DBH', 432000, 432000, 432000, 431790],
  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 04', 'Sub Kegiatan Koordinasi Pelaksanaan Forum Perangkat Daerah/Lintas Perangkat Daerah', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 4374000, 4374000, 4374000, 4345000],
  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 04', 'Sub Kegiatan Koordinasi Pelaksanaan Forum Perangkat Daerah/Lintas Perangkat Daerah', '5 1 02 02 01 0003', 'Honorarium Narasumber atau Pembahas,Moderator,Pembawa Acara & Panitia', 'DBH', 1700000, 1700000, 1700000, 1700000],

  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 05', 'Sub Kegiatan Pelaksanaan Musrenbang Kabupaten/Kota', '5 1 02 01 01 0025', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Kertas dan Cover', 'DBH', 297700, 297700, 297700, 297700],
  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 05', 'Sub Kegiatan Pelaksanaan Musrenbang Kabupaten/Kota', '5 1 02 01 01 0026', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Bahan Cetak', 'DBH', 1504500, 1504500, 1504500, 1503200],
  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 05', 'Sub Kegiatan Pelaksanaan Musrenbang Kabupaten/Kota', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 5920000, 2960000, 2960000, 2960000],
  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 05', 'Sub Kegiatan Pelaksanaan Musrenbang Kabupaten/Kota', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'PD', 6068000, 6068000, 6068000, 6068000],
  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 05', 'Sub Kegiatan Pelaksanaan Musrenbang Kabupaten/Kota', '5 1 02 02 01 0003', 'Honorarium Narasumber atau Pembahas,Moderator,Pembawa Acara & Panitia', 'DBH', 1700000, 1700000, 1700000, 1700000],

  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 06', 'Sub Kegiatan Penyiapan Bahan Koordinasi Musrenbang Kecamatan', '5 1 02 01 01 0026', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Bahan Cetak', 'DBH', 500000, 500000, 500000, 500000],
  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 06', 'Sub Kegiatan Penyiapan Bahan Koordinasi Musrenbang Kecamatan', '5 1 02 04 01 0003', 'Belanja Perjalanan Dalam Kota', 'PD', 10560000, 10560000, 10560000, 10560000],
  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 06', 'Sub Kegiatan Penyiapan Bahan Koordinasi Musrenbang Kecamatan', '5 1 02 04 01 0003', 'Belanja Perjalanan Dalam Kota', 'DBH', 4980000, 4570000, 4570000, 4565000],

  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 07', 'Sub Kegiatan Koordinasi Penyusunan & Penetapan Dokumen Perencanaan Pembangunan Daerah Kab/Kota', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DBH', 1070660, 1070660, 1070660, 752640],
  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 07', 'Sub Kegiatan Koordinasi Penyusunan & Penetapan Dokumen Perencanaan Pembangunan Daerah Kab/Kota', '5 1 02 01 01 0026', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Bahan Cetak', 'DBH', 8480994, 8480994, 8480994, 4815200],
  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 07', 'Sub Kegiatan Koordinasi Penyusunan & Penetapan Dokumen Perencanaan Pembangunan Daerah Kab/Kota', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 2080000, 2080000, 2080000, 1880000],
  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 07', 'Sub Kegiatan Koordinasi Penyusunan & Penetapan Dokumen Perencanaan Pembangunan Daerah Kab/Kota', '5 1 02 02 01 0071', 'Belanja Lembur', 'PD', 17100000, 17100000, 17100000, 17100000],
  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 07', 'Sub Kegiatan Koordinasi Penyusunan & Penetapan Dokumen Perencanaan Pembangunan Daerah Kab/Kota', '5 1 02 02 01 0071', 'Belanja Lembur', 'Pghemtan Blanja', 0, 0, 20880000, 20874000],
  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 07', 'Sub Kegiatan Koordinasi Penyusunan & Penetapan Dokumen Perencanaan Pembangunan Daerah Kab/Kota', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Biasa', 'PD', 14472000, 14472000, 14472000, 13164000],
  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 07', 'Sub Kegiatan Koordinasi Penyusunan & Penetapan Dokumen Perencanaan Pembangunan Daerah Kab/Kota', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Biasa', 'DBH', 69730000, 69730000, 69730000, 69623224],
  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 07', 'Sub Kegiatan Koordinasi Penyusunan & Penetapan Dokumen Perencanaan Pembangunan Daerah Kab/Kota', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Biasa', 'Pghemtan Blanja', 0, 0, 78121984, 25228600],
  ['5 01 02', '5 01 02 2 01', K2_201, '5 01 02 2 01 07', 'Sub Kegiatan Koordinasi Penyusunan & Penetapan Dokumen Perencanaan Pembangunan Daerah Kab/Kota', '5 1 02 10 01 0002', 'Belanja Modal Personal Computer', 'Pghemtan Blanja', 0, 0, 24500000, 0],

  // 5 01 02 - 2 02
  ['5 01 02', '5 01 02 2 02', K2_202, '5 01 02 2 02 02', 'Sub Kegiatan Pembinaan dan Pemanfaatan Data dan Informasi Perencanaan Pembangunan Perangkat Daerah', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DBH', 133640, 133640, 133640, 0],
  ['5 01 02', '5 01 02 2 02', K2_202, '5 01 02 2 02 02', 'Sub Kegiatan Pembinaan dan Pemanfaatan Data dan Informasi Perencanaan Pembangunan Perangkat Daerah', '5 1 02 01 01 0026', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Bahan Cetak', 'DBH', 216000, 216000, 3358000, 0],
  ['5 01 02', '5 01 02 2 02', K2_202, '5 01 02 2 02 02', 'Sub Kegiatan Pembinaan dan Pemanfaatan Data dan Informasi Perencanaan Pembangunan Perangkat Daerah', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 6500000, 6500000, 10140000, 6240000],
  ['5 01 02', '5 01 02 2 02', K2_202, '5 01 02 2 02 02', 'Sub Kegiatan Pembinaan dan Pemanfaatan Data dan Informasi Perencanaan Pembangunan Perangkat Daerah', '5 1 02 02 01 0003', 'Honorarium Narasumber atau Pembahas,Moderator,Pembawa Acara & Panitia', 'DBH', 0, 0, 4700000, 0],

  // 5 01 02 - 2 03
  ['5 01 02', '5 01 02 2 03', K2_203, '5 01 02 2 03 01', 'Sub Kegiatan Koordinasi Pengendalian Perencanaan dan Pelaksanaan Pembangunan Daerah di Kabupaten/Kota', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor- Kertas dan Cover', 'DBH', 91600, 91600, 91600, 0],
  ['5 01 02', '5 01 02 2 03', K2_203, '5 01 02 2 03 01', 'Sub Kegiatan Koordinasi Pengendalian Perencanaan dan Pelaksanaan Pembangunan Daerah di Kabupaten/Kota', '5 1 02 01 01 0026', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan Cetak', 'DBH', 1395725, 1395725, 1395725, 0],
  ['5 01 02', '5 01 02 2 03', K2_203, '5 01 02 2 03 01', 'Sub Kegiatan Koordinasi Pengendalian Perencanaan dan Pelaksanaan Pembangunan Daerah di Kabupaten/Kota', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 6760000, 6760000, 10920000, 6240000],
  ['5 01 02', '5 01 02 2 03', K2_203, '5 01 02 2 03 01', 'Sub Kegiatan Koordinasi Pengendalian Perencanaan dan Pelaksanaan Pembangunan Daerah di Kabupaten/Kota', '5 1 02 02 01 0003', 'Honorarium Narasumber atau Pembahas,Moderator,Pembawa Acara & Panitia', 'DBH', 0, 0, 7200000, 7200000],
  ['5 01 02', '5 01 02 2 03', K2_203, '5 01 02 2 03 01', 'Sub Kegiatan Koordinasi Pengendalian Perencanaan dan Pelaksanaan Pembangunan Daerah di Kabupaten/Kota', '5 1 02 02 01 0071', 'Belanja Lembur', 'DBH', 0, 0, 20400000, 0],

  ['5 01 02', '5 01 02 2 03', K2_203, '5 01 02 2 03 03', 'Sub Kegiatan Monitoring, Evaluasi dan Penyusunan Laporan Berkala Pelaksanaan Pembangunan Daerah', '5 1 02 01 01 0025', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Kertas dan Cover', 'DBH', 744250, 744250, 744250, 0],
  ['5 01 02', '5 01 02 2 03', K2_203, '5 01 02 2 03 03', 'Sub Kegiatan Monitoring, Evaluasi dan Penyusunan Laporan Berkala Pelaksanaan Pembangunan Daerah', '5 1 02 01 01 0026', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Bahan Cetak', 'DBH', 774800, 774800, 774800, 0],
  ['5 01 02', '5 01 02 2 03', K2_203, '5 01 02 2 03 03', 'Sub Kegiatan Monitoring, Evaluasi dan Penyusunan Laporan Berkala Pelaksanaan Pembangunan Daerah', '5 1 02 04 01 0003', 'Belanja Perjalanan Dalam Kota', 'DBH', 8730000, 8730000, 2700000, 1715000],

  // 5 01 02 - 2 04
  ['5 01 02', '5 01 02 2 04', K2_204, '5 01 02 2 04 02', 'Sub Kegiatan Penerapan Sistem Informasi Pemerintahan Daerah di Bidang Pembangunan Daerah', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DBH', 733992, 733992, 733992, 545456],
  ['5 01 02', '5 01 02 2 04', K2_204, '5 01 02 2 04 02', 'Sub Kegiatan Penerapan Sistem Informasi Pemerintahan Daerah di Bidang Pembangunan Daerah', '5 1 02 01 01 0025', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Kertas dan Cover', 'DBH', 474030, 474030, 474030, 0],
  ['5 01 02', '5 01 02 2 04', K2_204, '5 01 02 2 04 02', 'Sub Kegiatan Penerapan Sistem Informasi Pemerintahan Daerah di Bidang Pembangunan Daerah', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 2880000, 2880000, 2880000, 2100000],

  // 5 01 03 - 2 01
  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 01', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Pemerintahan (RPJPD, RPJMD dan RKPD)', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DBH', 20560, 20560, 20560, 10000],
  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 01', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Pemerintahan (RPJPD, RPJMD dan RKPD)', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 3000000, 3000000, 1480000, 1480000],

  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 02', 'Sub Kegiatan Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Pemerintahan', '5 1 02 01 01 0025', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Kertas dan Cover', 'DBH', 143125, 143125, 143125, 143000],
  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 02', 'Sub Kegiatan Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Pemerintahan', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 4200000, 4200000, 1920000, 0],

  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 03', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Pemerintahan', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DBH', 51400, 51400, 51400, 0],
  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 03', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Pemerintahan', '5 1 02 01 01 0025', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Kertas dan Cover', 'DBH', 183200, 183200, 183200, 145415],
  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 03', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Pemerintahan', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DAU', 2100000, 2100000, 2100000, 750000],
  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 03', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Pemerintahan', '5 1 02 04 01 0003', 'Belanja Perjalanan Dalam Kota', 'DBH', 3600000, 3600000, 3600000, 3080000],

  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 04', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Pemerintahan', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DBH', 61680, 61680, 61680, 0],
  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 04', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Pemerintahan', '5 1 02 01 01 0025', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Kertas dan Cover', 'DBH', 183200, 183200, 183200, 0],
  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 04', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Pemerintahan', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 3000000, 3000000, 2000000, 1200000],

  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 05', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pemb. Daerah Bidang Pembangunan Manusia (RPJPD, RPJMD dan RKPD)', '5 1 02 01 01 0026', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Bahan Cetak', 'DBH', 320600, 320600, 320600, 320500],
  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 05', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pemb. Daerah Bidang Pembangunan Manusia (RPJPD, RPJMD dan RKPD)', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 1500000, 1500000, 0, 0],
  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 05', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pemb. Daerah Bidang Pembangunan Manusia (RPJPD, RPJMD dan RKPD)', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Biasa', 'DBH', 7666000, 7666000, 7491000, 7459000],

  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 06', 'Sub Kegiatan Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Pembangunan Manusia', '5 1 02 01 01 0025', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Kertas dan Cover', 'DBH', 91600, 91600, 91600, 0],
  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 06', 'Sub Kegiatan Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Pembangunan Manusia', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 2100000, 2100000, 0, 0],

  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 07', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Pembangunan Manusia', '5 1 02 01 01 0025', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Kertas dan Cover', 'DBH', 183200, 183200, 91600, 0],
  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 07', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Pembangunan Manusia', '5 1 02 01 01 0025', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Kertas dan Cover', 'DAU', 0, 0, 91600, 0],
  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 07', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Pembangunan Manusia', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 1800000, 1800000, 1100000, 1100000],
  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 07', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Pembangunan Manusia', '5 1 02 04 01 0003', 'Belanja Perjalanan Dalam Kota', 'DBH', 1710000, 1710000, 0, 0],

  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 08', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Pembangunan Manusia', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DAU', 0, 0, 4112, 0],
  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 08', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Pembangunan Manusia', '5 1 02 01 01 0025', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Kertas dan Cover', 'DBH', 91600, 91600, 91600, 0],
  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 08', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Pembangunan Manusia', '5 1 02 01 01 0026', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan cetak', 'DBH', 72000, 72000, 72000, 0],
  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 08', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Pembangunan Manusia', '5 1 02 02 01 0071', 'Belanja Lembur', 'Pghemtan Blanja', 0, 0, 4500000, 0],
  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 08', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Pembangunan Manusia', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Biasa', 'Pghemtan Blanja', 0, 0, 25444000, 0],
  ['5 01 03', '5 01 03 2 01', K3_201, '5 01 03 2 01 08', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Pembangunan Manusia', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Biasa', 'DBH', 7375000, 7375000, 6030000, 4715000],

  // 5 01 03 - 2 02
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 01', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Perekonomian (RPJPD, RPJMD dan RKPD)', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'Pghemtan Blanja', 0, 0, 35980, 0],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 01', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Perekonomian (RPJPD, RPJMD dan RKPD)', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor- Kertas dan Cover', 'DBH', 183200, 183200, 183200, 183200],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 01', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Perekonomian (RPJPD, RPJMD dan RKPD)', '5 1 02 01 01 0026', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Bahan Cetak', 'DBH', 144000, 144000, 144000, 0],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 01', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Perekonomian (RPJPD, RPJMD dan RKPD)', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 1200000, 1200000, 400000, 400000],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 01', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Perekonomian (RPJPD, RPJMD dan RKPD)', '5 1 02 02 01 0071', 'Belanja Lembur', 'Pghemtan Blanja', 0, 0, 4560000, 4530000],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 01', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Perekonomian (RPJPD, RPJMD dan RKPD)', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Biasa', 'Pghemtan Blanja', 0, 0, 15404000, 0],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 01', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Perekonomian (RPJPD, RPJMD dan RKPD)', '5 1 02 04 01 0003', 'Belanja Perjalanan Dinas Dalam Kota', 'DBH', 3780000, 3780000, 0, 0],

  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 02', 'Sub Kegiatan Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Perekonomian', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor- Kertas dan Cover', 'DBH', 183200, 183200, 183200, 183200],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 02', 'Sub Kegiatan Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Perekonomian', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 3000000, 3000000, 3800000, 2250000],

  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 03', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Perekonomian', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DBH', 46260, 46260, 46260, 0],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 03', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Perekonomian', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor- Kertas dan Cover', 'DBH', 183200, 183200, 183200, 183200],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 03', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Perekonomian', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 2100000, 2100000, 2100000, 1800000],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 03', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Perekonomian', '5 1 02 04 01 0003', 'Belanja Perjalanan Dalam Kota', 'DBH', 2740000, 2740000, 2740000, 0],

  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 04', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Perekonomian', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor-Kertas dan cover', 'DBH', 166025, 166025, 166025, 0],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 04', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Perekonomian', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 1500000, 1500000, 1500000, 646025],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 04', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Perekonomian', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Biasa', 'DBH', 7666000, 7666000, 7084000, 6296736],

  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 05', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang SDA (RPJPD, RPJMD dan RKPD)', '5 1 02 01 01 0026', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan cetak', 'DBH', 87020, 87020, 87020, 0],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 05', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang SDA (RPJPD, RPJMD dan RKPD)', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 1500000, 1500000, 2000000, 0],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 05', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang SDA (RPJPD, RPJMD dan RKPD)', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Biasa', 'DBH', 7434000, 7434000, 7434000, 0],

  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 06', 'Sub Kegiatan Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang SDA', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor-Kertas dan cover', 'DBH', 70990, 70990, 70990, 70990],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 06', 'Sub Kegiatan Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang SDA', '5 1 02 01 01 0029', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan komputer', 'DBH', 50000, 50000, 50000, 50000],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 06', 'Sub Kegiatan Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang SDA', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 1500000, 1500000, 1000000, 1000000],

  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 07', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang SDA', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DBH', 92520, 92520, 92520, 92520],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 07', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang SDA', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor-Kertas dan cover', 'DBH', 145415, 145415, 145415, 145415],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 07', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang SDA', '5 1 02 01 01 0029', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan komputer', 'DBH', 95000, 95000, 95000, 95000],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 07', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang SDA', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 3600000, 3600000, 3900000, 2640000],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 07', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang SDA', '5 1 02 04 01 0003', 'Belanja Perjalanan Dalam Kota', 'DBH', 2980000, 2980000, 2980000, 0],

  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 08', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang SDA', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor-Kertas dan cover', 'DBH', 162590, 162590, 162590, 74425],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 08', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang SDA', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 1500000, 1500000, 1200000, 1200000],
  ['5 01 03', '5 01 03 2 02', K3_202, '5 01 03 2 02 08', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang SDA', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Biasa', 'DBH', 7666000, 7666000, 5020000, 4743000],

  // 5 01 03 - 2 03
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 01', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Infrastruktur (RPJPD, RPJMD dan RKPD)', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DAU', 0, 0, 714460, 0],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 01', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Infrastruktur (RPJPD, RPJMD dan RKPD)', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor-Kertas dan cover', 'DBH', 183200, 0, 0, 0],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 01', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Infrastruktur (RPJPD, RPJMD dan RKPD)', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor-Kertas dan cover', 'DAU', 0, 0, 2198400, 0],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 01', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Infrastruktur (RPJPD, RPJMD dan RKPD)', '5 1 02 01 01 0029', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan komputer', 'DAU', 0, 0, 2100000, 0],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 01', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Infrastruktur (RPJPD, RPJMD dan RKPD)', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Biasa', 'DBH', 7666000, 7666000, 7666000, 0],

  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 02', 'Sub Kegiatan Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Infrastruktur', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor- Kertas dan Cover', 'DBH', 91600, 0, 0, 0],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 02', 'Sub Kegiatan Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Infrastruktur', '5 1 02 01 01 0026', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan Cetak', 'DBH', 536001, 0, 0, 0],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 02', 'Sub Kegiatan Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Infrastruktur', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 3700000, 3700000, 3700000, 3675000],

  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 03', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Infrastruktur', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'Pghemtan Blanja', 0, 0, 311484, 0],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 03', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Infrastruktur', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor- Kertas dan Cover', 'DBH', 183200, 91600, 91600, 91600],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 03', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Infrastruktur', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor- Kertas dan Cover', 'Pghemtan Blanja', 0, 0, 366400, 0],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 03', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Infrastruktur', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'Pghemtan Blanja', 1800000, 1800000, 9600000, 4725000],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 03', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Infrastruktur', '5 1 02 04 01 0003', 'Belanja Perjalanan Dinas Dalam Kota', 'Pghemtan Blanja', 3420000, 3420000, 9720000, 0],

  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 04', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Infrastruktur', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor- Kertas dan Cover', 'DBH', 91600, 91600, 91600, 91600],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 04', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Infrastruktur', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor- Kertas dan Cover', 'Pghemtan Blanja', 0, 0, 91600, 0],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 04', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Infrastruktur', '5 1 02 02 01 0071', 'Belanja Lembur', 'Pghemtan Blanja', 0, 0, 4500000, 4500000],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 04', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Infrastruktur', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Dalam Biasa', 'DBH', 13264000, 13264000, 13264000, 12375072],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 04', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Infrastruktur', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Dalam Biasa', 'Pghemtan Blanja', 0, 0, 15404000, 0],

  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 05', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Kewilayahan (RPJPD, RPJMD dan RKPD)', '5 1 02 01 01 0026', 'Belanja Alat/Bahan untuk Kegiatan Kantor- Bahan Cetak', '-', 606850, 0, 0, 0],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 05', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Kewilayahan (RPJPD, RPJMD dan RKPD)', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 1800000, 1800000, 1800000, 1800000],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 05', 'Sub Kegiatan Koordinasi Penyusunan Dokumen Perencanaan Pembangunan Daerah Bidang Kewilayahan (RPJPD, RPJMD dan RKPD)', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Dalam Biasa', 'DBH', 7550000, 7550000, 7550000, 860000],

  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 06', 'Sub Kegiatan Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Kewilayahan', '5 1 02 01 01 0026', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan Cetak', '-', 320000, 0, 0, 0],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 06', 'Sub Kegiatan Asistensi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Kewilayahan', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 1800000, 1800000, 1800000, 1350000],

  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 07', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Kewilayahan', '5 1 02 01 01 0029', 'Belanja Alat/Bahan untuk Kegiatan Kantor-Bahan Komputer', '-', 257000, 0, 0, 0],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 07', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Kewilayahan', '5 1 02 01 01 0052', 'Belanja Makanan dan Minuman Rapat', 'DBH', 1500000, 1500000, 1500000, 0],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 07', 'Sub Kegiatan Pelaksanaan Monitoring dan Evaluasi Penyusunan Dokumen Perencanaan Pembangunan Perangkat Daerah Bidang Kewilayahan', '5 1 02 04 01 0003', 'Belanja Perjalanan Dinas Dalam Kota', 'DBH', 3420000, 3420000, 3420000, 0],

  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 08', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Kewilayahan', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DAU', 0, 0, 35980, 0],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 08', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Kewilayahan', '5 1 02 01 01 0029', 'Belanja Alat/Bahan untuk Kegiatan Kantor-Bahan Komputer', 'DBH', 203750, 203750, 203750, 203000],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 08', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Kewilayahan', '5 1 02 02 01 0071', 'Belanja Lembur', 'Pghemtan Blanja', 0, 0, 4560000, 4542000],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 08', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Kewilayahan', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Biasa', 'DBH', 12401000, 12401000, 11889000, 10829572],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 08', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Kewilayahan', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Biasa', 'Pghemtan Blanja', 0, 0, 15216000, 0],
  ['5 01 03', '5 01 03 2 03', K3_203, '5 01 03 2 03 08', 'Sub Kegiatan Koordinasi Pelaksanaan Sinergitas dan Harmonisasi Perencanaan Pembangunan Daerah Bidang Kewilayahan', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Biasa', 'DAU', 0, 0, 700000, 0],

  // 5 05 02 - 2 03
  ['5 05 02', '5 05 02 2 03', K4_203, '5 05 02 2 03 04', 'Penelitian dan Pengembangan Pertanian, Perkebunan dan Pangan', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DAU', 110000, 132000, 132000, 0],
  ['5 05 02', '5 05 02 2 03', K4_203, '5 05 02 2 03 04', 'Penelitian dan Pengembangan Pertanian, Perkebunan dan Pangan', '5 1 02 01 01 0024', 'Belanja alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor', 'DBH', 736340, 736340, 736340, 0],
  ['5 05 02', '5 05 02 2 03', K4_203, '5 05 02 2 03 04', 'Penelitian dan Pengembangan Pertanian, Perkebunan dan Pangan', '5 1 02 01 01 0025', 'Belanja alat/Bahan untuk Kegiatan Kantor- Kertas dan Cover', 'DBH', 1396900, 1396900, 1396900, 0],
  ['5 05 02', '5 05 02 2 03', K4_203, '5 05 02 2 03 04', 'Penelitian dan Pengembangan Pertanian, Perkebunan dan Pangan', '5 1 02 01 01 0026', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan Cetak', 'DBH', 6363140, 6363140, 6363140, 0],
  ['5 05 02', '5 05 02 2 03', K4_203, '5 05 02 2 03 04', 'Penelitian dan Pengembangan Pertanian, Perkebunan dan Pangan', '5 1 02 01 01 0029', 'Belanja alat/Bahan untuk Kegiatan Kantor-Bahan komputer', 'DBH', 475000, 475000, 475000, 0],
  ['5 05 02', '5 05 02 2 03', K4_203, '5 05 02 2 03 04', 'Penelitian dan Pengembangan Pertanian, Perkebunan dan Pangan', '5 1 02 02 01 0003', 'Honorarium Narasumber atau Pembahas, Moderator, Pembawa Acara, dan Panitia', 'DBH', 61200000, 20400000, 20400000, 0],
  ['5 05 02', '5 05 02 2 03', K4_203, '5 05 02 2 03 04', 'Penelitian dan Pengembangan Pertanian, Perkebunan dan Pangan', '5 1 02 02 01 0071', 'Belanja Lembur', 'DBH', 0, 21610415, 21610415, 8424000],
  ['5 05 02', '5 05 02 2 03', K4_203, '5 05 02 2 03 04', 'Penelitian dan Pengembangan Pertanian, Perkebunan dan Pangan', '5 1 02 04 01 0001', 'Belanja Perjalanan Dinas Biasa', 'Pghemtan Blanja', 0, 0, 51956000, 0],
  ['5 05 02', '5 05 02 2 03', K4_203, '5 05 02 2 03 04', 'Penelitian dan Pengembangan Pertanian, Perkebunan dan Pangan', '5 1 02 04 01 0003', 'Belanja Perjalanan Dinas Dalam Kota', 'DBH', 20400000, 21420000, 0, 0],
];

const TAHUN_LPJ = 2026;

export const REFERENCE_LPJ_RECORDS: BudgetRecord[] = RAW_LPJ_ROWS.map((row) => {
  const [
    programKode,
    kegiatanKode,
    kegiatanNama,
    subkegiatanKode,
    subkegiatanNama,
    kodeRekening,
    uraian,
    sumberDana,
    paguInduk,
    paguPergeseran,
    paguPerubahan,
    totalSpj,
    disambiguator,
  ] = row;

  const programNama = PROGRAM_NAME_BY_CODE.get(programKode) ?? programKode;
  const compositeKey = buildCompositeKey({
    tahun: TAHUN_LPJ,
    programKode,
    kegiatanKode,
    subkegiatanKode,
    kodeRekening,
    sumberDana,
    disambiguator,
  });

  const isGaji = kodeRekening.startsWith('5 1 01');
  return buildBudgetRecord({
    compositeKey,
    tahun: TAHUN_LPJ,
    programKode,
    programNama,
    kegiatanKode,
    kegiatanNama,
    subkegiatanKode,
    subkegiatanNama,
    kodeRekening,
    uraian,
    sumberDana,
    paguInduk,
    paguPergeseran,
    paguPerubahan,
    spjLsGaji: isGaji ? totalSpj : 0,
    spjLsBarjas: isGaji ? 0 : totalSpj,
    spjUpGuTu: 0,
    totalRealisasiInput: totalSpj,
  });
});

const totalPagu = REFERENCE_LPJ_RECORDS.reduce((acc, r) => acc + r.paguPerubahan, 0);
const totalRealisasi = REFERENCE_LPJ_RECORDS.reduce((acc, r) => acc + r.totalRealisasi, 0);
const totalSisa = totalPagu - totalRealisasi;

export const REFERENCE_LPJ_SNAPSHOT: Snapshot = {
  id: 'snap-lpj-2026-ref',
  tahun: TAHUN_LPJ,
  periodeLabel: 'Kumulatif Tahunan (LPJ Pengesahan Keuangan)',
  triwulan: 'TW4',
  isCumulative: true,
  isActive: true,
  isReferenceSeed: true,
  fileName: 'PENGESAHAN KEUANGAN.pdf (Referensi Kertas Kerja)',
  sheetName: 'LPJ_BAPPERIDA',
  uploadedAt: '2026-11-28T04:00:00.000Z',
  uploadedBy: 'Pengelola Keuangan SKPD',
  records: REFERENCE_LPJ_RECORDS,
  totalPagu,
  totalRealisasi,
  totalSisa,
  persentaseRealisasi: totalPagu > 0 ? (totalRealisasi / totalPagu) * 100 : 0,
  catatan: `Data acuan resmi Laporan Pertanggungjawaban Bendahara Pengeluaran BAPPERIDA Kabupaten Nagekeo (4 Program Resmi, ${RAW_LPJ_ROWS.length} pos rekening belanja).`,
};
