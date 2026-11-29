import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import {
  ApiError,
  AuthSessionResponse,
  claimInitialAdmin,
  loginWithCredentials,
  validatePasswordClientPolicy,
} from '../services/authService';

interface LoginPageProps {
  needsInitialSetup: boolean;
  instansiName: string;
  sessionNotice?: string | null;
  onAuthenticated: (session: AuthSessionResponse) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  needsInitialSetup,
  instansiName,
  sessionNotice,
  onAuthenticated,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lockoutSeconds, setLockoutSeconds] = useState<number>(0);

  const policy = useMemo(() => validatePasswordClientPolicy(password), [password]);

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockoutSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSeconds]);

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!policy.valid) {
      setErrorMsg('Kata sandi belum memenuhi seluruh kriteria keamanan minimum.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      const session = await claimInitialAdmin(password);
      onAuthenticated(session);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Gagal mengaktifkan kredensial administrator awal.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!username.trim() || !password) {
      setErrorMsg('Masukkan nama pengguna dan kata sandi terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      const session = await loginWithCredentials(username.trim(), password);
      onAuthenticated(session);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
        if (err.status === 429 && err.retryAfterSeconds) {
          setLockoutSeconds(err.retryAfterSeconds);
        }
      } else {
        setErrorMsg('Terjadi gangguan koneksi saat memverifikasi akun.');
      }
    } finally {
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
                <li>• Verifikasi sesi server dengan token bertanda tangan kriptografis.</li>
                <li>• Pembatasan akses berbasis peran (Admin Keuangan &amp; Pimpinan).</li>
                <li>• Penguncian otomatis 5 menit setelah 5x percobaan login gagal.</li>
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

        {/* Right: Authentication Form */}
        <section className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-center">
          {sessionNotice && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
              <span>{sessionNotice}</span>
            </div>
          )}

          {needsInitialSetup ? (
            <div>
              <div className="inline-flex items-center gap-2 rounded-lg bg-blue-50 border border-blue-200 px-3 py-1 text-xs font-bold text-[#1565D8]">
                <KeyRound className="h-3.5 w-3.5" />
                <span>Aktivasi Keamanan Awal</span>
              </div>

              <h1 className="mt-3 text-2xl font-extrabold text-[#0A2558]">
                Buat Kata Sandi Administrator Utama
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                Sistem SIPANGGAR belum memiliki kata sandi aktif. Tetapkan kata sandi kuat untuk
                akun <strong className="text-slate-900">admin.keuangan</strong> (Ernesta Bay Wea,
                SE) guna mengunci akses sistem sebelum digunakan.
              </p>

              <form onSubmit={handleClaimSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Akun Administrator
                  </label>
                  <div className="mt-1 flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-700">
                    <UserRound className="h-4 w-4 text-slate-500" />
                    <span>admin.keuangan — Ernesta Bay Wea, SE</span>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="claim-password"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Kata Sandi Baru Administrator
                  </label>
                  <div className="relative mt-1">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="claim-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      required
                      placeholder="Minimal 10 karakter kombinasi kuat"
                      className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-11 py-2.5 text-sm text-slate-900 focus:border-[#1565D8] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Live Password Strength Checklist */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
                  <div className="text-[11px] font-bold text-slate-700 mb-2">
                    Kriteria Kata Sandi Kuat:
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {policy.checks.map((item) => (
                      <div
                        key={item.id}
                        className={`flex items-center gap-1.5 text-xs ${
                          item.passed ? 'text-emerald-700 font-medium' : 'text-slate-500'
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                            item.passed
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-200 text-slate-400'
                          }`}
                        >
                          <Check className="h-2.5 w-2.5" />
                        </span>
                        <span>{item.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="claim-confirm"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Konfirmasi Kata Sandi
                  </label>
                  <div className="relative mt-1">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="claim-confirm"
                      type={showConfirm ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      required
                      placeholder="Ulangi kata sandi administrator"
                      className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-11 py-2.5 text-sm text-slate-900 focus:border-[#1565D8] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((v) => !v)}
                      aria-label={
                        showConfirm ? 'Sembunyikan konfirmasi' : 'Tampilkan konfirmasi'
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showConfirm ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {errorMsg && (
                  <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F52B8] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#0A3D8F] disabled:opacity-60 transition-colors"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    {submitting
                      ? 'Mengenkripsi & Mengaktifkan...'
                      : 'Aktifkan Keamanan & Masuk ke Dashboard'}
                  </span>
                </button>
              </form>
            </div>
          ) : (
            <div>
              <div className="inline-flex items-center gap-2 rounded-lg bg-slate-100 border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700">
                <Lock className="h-3.5 w-3.5 text-[#1565D8]" />
                <span>Otentikasi Resmi Pengguna</span>
              </div>

              <h1 className="mt-3 text-2xl font-extrabold text-[#0A2558]">
                Masuk ke Dashboard SIPANGGAR
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                Gunakan akun resmi yang terdaftar pada BAPPERIDA Kabupaten Nagekeo untuk mengakses
                data anggaran dan realisasi keuangan.
              </p>

              <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="login-username"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Nama Pengguna (Username)
                  </label>
                  <div className="relative mt-1">
                    <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="login-username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      autoComplete="username"
                      required
                      placeholder="Contoh: admin.keuangan atau kepala.bapperida"
                      className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:border-[#1565D8] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Kata Sandi
                  </label>
                  <div className="relative mt-1">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      required
                      placeholder="Masukkan kata sandi akun"
                      className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-11 py-2.5 text-sm text-slate-900 focus:border-[#1565D8] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {lockoutSeconds > 0 && (
                  <div className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-3 text-xs font-semibold text-red-900">
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                    <span>
                      Akses login terkunci sementara demi keamanan. Coba lagi dalam{' '}
                      <span className="tabular-nums underline">{lockoutSeconds} detik</span>.
                    </span>
                  </div>
                )}

                {errorMsg && lockoutSeconds === 0 && (
                  <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || lockoutSeconds > 0}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F52B8] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#0A3D8F] disabled:opacity-60 transition-colors"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>{submitting ? 'Memverifikasi Kredensial...' : 'Masuk ke SIPANGGAR'}</span>
                </button>
              </form>

              <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-[11px] text-slate-600 leading-relaxed">
                Akun akses resmi dikelola oleh Administrator Keuangan BAPPERIDA. Untuk masuk sebagai
                Pimpinan (<code className="font-mono font-semibold text-slate-800">kepala.bapperida</code>),
                Administrator Keuangan (<code className="font-mono font-semibold text-slate-800">admin.keuangan</code>)
                harus masuk terlebih dahulu dan menetapkan kata sandi Pimpinan melalui menu{' '}
                <strong>Pengaturan &rarr; Manajemen Akun</strong>.
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
