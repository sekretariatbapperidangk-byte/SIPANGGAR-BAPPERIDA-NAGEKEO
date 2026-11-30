import React, { useState } from 'react';
import {
  AlertCircle,
  Lock,
  LogIn,
  ShieldCheck,
} from 'lucide-react';
import {
  AccessDeniedError,
  BOOTSTRAPPED_ADMIN_EMAIL,
  signInWithGooglePopup,
} from '../services/authService';
import { UserAccount } from '../types/budget';

interface LoginPageProps {
  instansiName: string;
  sessionNotice?: string | null;
  authError?: string | null;
  onAuthenticated: (user: UserAccount) => Promise<void>;
  onStartPopupSignIn?: () => void;
  onEndPopupSignIn?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  instansiName,
  sessionNotice,
  authError,
  onAuthenticated,
  onStartPopupSignIn,
  onEndPopupSignIn,
}) => {
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const formatReadableError = (raw: string | null): string | null => {
    if (!raw) return null;
    if (raw.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(raw) as {
          error?: string;
          operationType?: string;
          path?: string;
        };
        if (parsed.error) {
          return `Gagal mengakses layanan data (${parsed.operationType || 'read'}: ${
            parsed.path || 'firestore'
          }): ${parsed.error}`;
        }
      } catch {
        // Keep raw message if JSON parsing fails
      }
    }
    return raw;
  };

  const displayedError = formatReadableError(localError || authError || null);

  const handleGoogleLogin = async () => {
    setLocalError(null);
    setSubmitting(true);
    onStartPopupSignIn?.();
    try {
      const user = await signInWithGooglePopup();
      await onAuthenticated(user);
    } catch (err) {
      if (err instanceof AccessDeniedError) {
        setLocalError(err.message);
      } else {
        setLocalError(
          err instanceof Error
            ? err.message
            : 'Terjadi kendala saat memverifikasi akun Google Anda.'
        );
      }
    } finally {
      onEndPopupSignIn?.();
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#EEF3F9] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-5xl overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Institutional Identity & Security Assurance */}
        <aside className="lg:col-span-5 bg-gradient-to-b from-[#0B1D3B] via-[#0F2C5C] to-[#08152C] text-white p-7 sm:p-9 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3.5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white/10 p-1.5 border border-white/15 shadow-inner">
                <img
                  src="/assets/aistudio/Lambang_Kabupaten_Nagekeo_e44b09ee.png"
                  alt="Lambang Kabupaten Nagekeo"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <div className="text-xl font-extrabold tracking-wide text-white">SIPANGGAR</div>
                <div className="text-xs text-blue-200 leading-snug">
                  Sistem Pemantauan Anggaran dan Realisasi
                </div>
              </div>
            </div>

            <div className="mt-7 border-t border-white/15 pt-6">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-300">
                Instansi Pengelola
              </div>
              <div className="mt-1 text-base font-bold text-white leading-snug">
                {instansiName}
              </div>
              <p className="mt-1.5 text-xs text-blue-100/85 leading-relaxed">
                Badan Perencanaan Pembangunan, Riset dan Inovasi Daerah Kabupaten Nagekeo
              </p>
            </div>

            <div className="mt-6 rounded-xl border border-white/15 bg-white/5 p-4 space-y-2.5 text-xs text-blue-100">
              <div className="flex items-center gap-2 font-bold text-white">
                <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>Akses Terbatas &amp; Terlindungi</span>
              </div>
              <ul className="space-y-1.5 text-[11px] text-blue-100/85 leading-relaxed">
                <li>• Otentikasi resmi Google Sign-In terverifikasi (Firebase Authentication).</li>
                <li>• Daftar akses email resmi (allowlist) &amp; aturan keamanan database ketat.</li>
                <li>• Pembatasan akses berbasis peran (Admin Keuangan &amp; Pimpinan read-only).</li>
                <li>• Penutupan sesi otomatis setelah 30 menit tanpa aktivitas.</li>
              </ul>
            </div>
          </div>

          <div className="mt-8 border-t border-white/15 pt-4">
            <p className="text-[11px] italic text-blue-200/90 leading-relaxed">
              &ldquo;Nagekeo Maju, Mandiri dan Berdaya Saing berlandaskan Iman dan Budaya&rdquo;
            </p>
          </div>
        </aside>

        {/* Right: Google Sign-In Authentication */}
        <section className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-center min-w-0">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-lg bg-slate-100 border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700">
              <Lock className="h-3.5 w-3.5 text-[#1565D8]" />
              <span>Otentikasi Resmi Pengguna</span>
            </div>

            <h1 className="mt-3 text-2xl font-extrabold text-[#0A2558]">
              Masuk ke Dashboard SIPANGGAR
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
              Gunakan akun Google resmi yang telah terdaftar pada daftar akses BAPPERIDA
              Kabupaten Nagekeo untuk memantau anggaran dan realisasi keuangan.
            </p>

            {sessionNotice && (
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 break-words">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                <span className="min-w-0 break-words">{sessionNotice}</span>
              </div>
            )}

            {displayedError && (
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 leading-relaxed break-words">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                <span className="min-w-0 break-words">{displayedError}</span>
              </div>
            )}

            <div className="mt-6">
              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleLogin}
                className="w-full inline-flex items-center justify-center gap-3 rounded-xl bg-[#0F52B8] px-5 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-[#0A3D8F] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#0F52B8] font-extrabold text-xs">
                  G
                </span>
                <span>
                  {submitting
                    ? 'Memverifikasi Akun Google...'
                    : 'Masuk dengan Akun Google Resmi'}
                </span>
                <LogIn className="h-4 w-4 opacity-90" />
              </button>
            </div>

            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-xs text-slate-600 space-y-2 leading-relaxed">
              <div className="font-bold text-slate-800">Panduan Akses Peran Pengguna:</div>
              <p>
                • <strong className="text-slate-900">Admin Keuangan:</strong> Masuk menggunakan
                email administrator utama (
                <code className="font-mono text-[11px] font-semibold text-slate-800">
                  {BOOTSTRAPPED_ADMIN_EMAIL}
                </code>
                ) untuk mengelola data anggaran, unggah Excel, dan mendaftarkan email pengguna lain.
              </p>
              <p>
                • <strong className="text-slate-900">Pimpinan BAPPERIDA:</strong> Gunakan akun
                Google yang telah didaftarkan oleh Admin Keuangan melalui menu{' '}
                <strong>Pengaturan &rarr; Manajemen Akun</strong> (akses pantau laporan dan
                realisasi tanpa izin ubah data).
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
