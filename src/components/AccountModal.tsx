import React from 'react';
import {
  LogOut,
  Mail,
  Shield,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { UserAccount } from '../types/budget';

interface AccountModalProps {
  open: boolean;
  currentUser: UserAccount;
  onLogout: () => void;
  onClose: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  open,
  currentUser,
  onLogout,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id="account-modal-title" className="text-base font-bold text-slate-900">
              Profil Sesi &amp; Keamanan Akun
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Detail pengguna aktif yang terautentikasi pada SIPANGGAR.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog akun"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {/* Authenticated User Card */}
          <div className="flex items-start gap-3.5 rounded-xl border border-blue-200 bg-blue-50/50 p-4">
            <div
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                currentUser.role === 'ADMIN'
                  ? 'bg-[#0F1E36] text-white'
                  : 'bg-blue-100 text-blue-800'
              }`}
            >
              {currentUser.role === 'ADMIN' ? (
                <Shield className="h-5 w-5" />
              ) : (
                <UserCheck className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-slate-900">
                  {currentUser.namaLengkap}
                </span>
                <span className="rounded bg-[#0F52B8] px-2 py-0.5 text-[10px] font-bold text-white">
                  {currentUser.role === 'ADMIN' ? 'ADMIN KEUANGAN' : 'PIMPINAN'}
                </span>
              </div>
              <div className="mt-0.5 text-xs text-slate-600">{currentUser.jabatan}</div>
              <div className="mt-2 text-[11px] text-slate-600 space-y-1">
                <div className="flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-[#1565D8] shrink-0" />
                  <span className="font-semibold text-slate-800 break-all">
                    {currentUser.email || currentUser.username}
                  </span>
                </div>
                {currentUser.nip && <div>NIP: {currentUser.nip}</div>}
                {currentUser.lastLoginAt && (
                  <div>
                    Login terakhir:{' '}
                    {new Date(currentUser.lastLoginAt).toLocaleString('id-ID', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Google Account Security Notice */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Perlindungan Akun Google &amp; Hak Akses RBAC</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Otentikasi SIPANGGAR terintegrasi langsung dengan akun Google terverifikasi. Untuk
              mengubah kata sandi atau mengaktifkan Verifikasi 2 Langkah (2FA), kelola melalui
              pengaturan keamanan Akun Google Anda.
            </p>
            <p className="text-[11px] text-slate-500">
              Hak akses Anda saat ini:{' '}
              <strong className="text-slate-700">
                {currentUser.role === 'ADMIN'
                  ? 'Administrator Keuangan (akses penuh kelola data, impor Excel, dan pengguna)'
                  : 'Pimpinan (pantau realisasi anggaran dan ekspor laporan, tanpa izin ubah data)'}
              </strong>
              .
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <span className="text-[11px] text-slate-500">
              Sesi otomatis keluar jika tidak ada aktivitas selama 30 menit.
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onLogout();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100 shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
