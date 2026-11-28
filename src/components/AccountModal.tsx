import React from 'react';
import { Check, Shield, UserCheck, X } from 'lucide-react';
import { UserAccount } from '../types/budget';

interface AccountModalProps {
  open: boolean;
  accounts: UserAccount[];
  currentUser: UserAccount;
  onSelectUser: (userId: string) => void;
  onClose: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  open,
  accounts,
  currentUser,
  onSelectUser,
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
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id="account-modal-title" className="text-base font-bold text-slate-900">
              Informasi Pengguna & Hak Akses
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Pilih peran pengguna untuk meninjau tampilan hak akses Admin atau Pimpinan.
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

        <div className="space-y-3 p-5">
          {accounts
            .filter((acc) => acc.aktif)
            .map((acc) => {
              const isSelected = acc.id === currentUser.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => {
                    onSelectUser(acc.id);
                    onClose();
                  }}
                  className={`flex w-full items-start justify-between gap-3 rounded-xl border p-4 text-left transition-colors ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/60'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                        acc.role === 'ADMIN'
                          ? 'bg-[#0F1E36] text-white'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {acc.role === 'ADMIN' ? (
                        <Shield className="h-4 w-4" />
                      ) : (
                        <UserCheck className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate">
                        {acc.namaLengkap}
                      </div>
                      <div className="text-xs text-slate-600">{acc.jabatan}</div>
                      <div className="mt-1 text-xs text-slate-500">
                        <span>@{acc.username}</span>
                        <span aria-hidden="true"> · </span>
                        <span>
                          {acc.role === 'ADMIN'
                            ? 'Akses penuh termasuk Import Excel & Pengaturan'
                            : 'Mode Pantau Eksekutif & Cetak Laporan'}
                        </span>
                      </div>
                    </div>
                  </div>
                  {isSelected && (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                </button>
              );
            })}

          <div className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 leading-relaxed">
            Catatan keamanan: Pergantian akun di sini digunakan untuk pratinjau hak akses lokal.
            Untuk implementasi produksi di instansi, hubungkan autentikasi ke SSO atau backend
            resmi instansi.
          </div>
        </div>
      </div>
    </div>
  );
};
