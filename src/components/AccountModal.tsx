import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Shield,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ApiError,
  changeOwnPassword,
  validatePasswordClientPolicy,
} from '../services/authService';
import { UserAccount } from '../types/budget';

interface AccountModalProps {
  open: boolean;
  currentUser: UserAccount;
  envPasscodeConfigured: boolean;
  onLogout: () => void;
  onClose: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  open,
  currentUser,
  envPasscodeConfigured,
  onLogout,
  onClose,
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const policy = useMemo(() => validatePasswordClientPolicy(newPassword), [newPassword]);

  if (!open) return null;

  const managedByServerSecret = envPasscodeConfigured && currentUser.id === 'usr-admin-01';

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!policy.valid) {
      setErrorMsg('Kata sandi baru belum memenuhi seluruh kriteria keamanan.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }

    setSaving(true);
    try {
      const res = await changeOwnPassword(currentPassword, newPassword);
      setSuccessMsg(res.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Gagal memperbarui kata sandi.');
      }
    } finally {
      setSaving(false);
    }
  };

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
              <div className="mt-1.5 text-[11px] text-slate-500 space-y-0.5">
                <div>
                  Username: <span className="font-semibold text-slate-700">@{currentUser.username}</span>
                  {currentUser.nip ? ` · NIP ${currentUser.nip}` : ''}
                </div>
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

          {/* Change Password Section */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <KeyRound className="h-4 w-4 text-[#1565D8]" />
              <span>Ubah Kata Sandi Akun</span>
            </div>

            {managedByServerSecret ? (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 leading-relaxed">
                Kata sandi akun Administrator utama saat ini dikendalikan oleh variabel
                lingkungan <code className="font-mono font-semibold">SIPANGGAR_ADMIN_PASSCODE</code>{' '}
                pada Secrets server. Pembaruan sandi dilakukan melalui panel Secrets server.
              </div>
            ) : (
              <form onSubmit={handleChangePassword} className="mt-3 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Kata Sandi Saat Ini
                  </label>
                  <div className="relative mt-1">
                    <input
                      type={showCurrent ? 'text' : 'password'}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      autoComplete="current-password"
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-9 text-xs text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrent((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showCurrent ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Kata Sandi Baru
                  </label>
                  <div className="relative mt-1">
                    <input
                      type={showNew ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      autoComplete="new-password"
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-9 text-xs text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showNew ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-50 p-2.5">
                  {policy.checks.map((c) => (
                    <div
                      key={c.id}
                      className={`flex items-center gap-1 text-[11px] ${
                        c.passed ? 'text-emerald-700 font-medium' : 'text-slate-500'
                      }`}
                    >
                      <Check className="h-3 w-3 shrink-0" />
                      <span>{c.label}</span>
                    </div>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Ulangi Kata Sandi Baru
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    required
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>

                {errorMsg && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-600 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {successMsg && (
                  <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 mt-0.5" />
                    <span>{successMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded-lg bg-[#0F1E36] px-4 py-2 text-xs font-bold text-white hover:bg-[#172B4D] disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : 'Perbarui Kata Sandi'}
                </button>
              </form>
            )}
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
