import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  Database,
  Mail,
  Save,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../services/authService';
import { syncSnapshotToExternalBackend } from '../services/dataService';
import {
  AppConfig,
  SecurityAuditEvent,
  Snapshot,
  StorageProviderType,
  UserAccount,
  UserRole,
} from '../types/budget';

interface PengaturanPageProps {
  config: AppConfig;
  onSaveConfig: (next: AppConfig) => Promise<void>;
  accounts: UserAccount[];
  currentUserId: string;
  onCreateUser: (payload: {
    email: string;
    namaLengkap: string;
    jabatan: string;
    nip?: string;
    role: UserRole;
  }) => Promise<void>;
  onUpdateUser: (
    userId: string,
    payload: { aktif?: boolean; role?: UserRole }
  ) => Promise<void>;
  securityLogs: SecurityAuditEvent[];
  activeSnapshot: Snapshot | null;
}

export const PengaturanPage: React.FC<PengaturanPageProps> = ({
  config,
  onSaveConfig,
  accounts,
  currentUserId,
  onCreateUser,
  onUpdateUser,
  securityLogs,
  activeSnapshot,
}) => {
  const [draft, setDraft] = useState<AppConfig>(config);
  const [saveNotice, setSaveNotice] = useState('');
  const [saveError, setSaveError] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);
  const [syncNotice, setSyncNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // User Invite Creation State
  const [showNewUserForm, setShowNewUserForm] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newNama, setNewNama] = useState('');
  const [newJabatan, setNewJabatan] = useState('');
  const [newNip, setNewNip] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('PIMPINAN');
  const [userActionNotice, setUserActionNotice] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [userSubmitting, setUserSubmitting] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveNotice('');
    setSaveError('');
    setSavingConfig(true);
    try {
      await onSaveConfig(draft);
      setSaveNotice(
        'Pengaturan aplikasi, ambang batas, dan integrasi berhasil disimpan ke Cloud Firestore.'
      );
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Gagal menyimpan pengaturan ke database.'
      );
    } finally {
      setSavingConfig(false);
    }
  };

  const handleTestSync = async () => {
    if (!activeSnapshot) return;
    setIsSyncing(true);
    setSyncNotice(null);
    const res = await syncSnapshotToExternalBackend(activeSnapshot, draft);
    setIsSyncing(false);
    setSyncNotice({ ok: res.ok, text: res.message });
    if (res.ok && res.syncedAt) {
      const updated: AppConfig = {
        ...draft,
        integration: {
          ...draft.integration,
          lastSyncAt: res.syncedAt,
          lastSyncMessage: res.message,
        },
      };
      setDraft(updated);
      try {
        await onSaveConfig(updated);
      } catch {
        // Ignore secondary save warning
      }
    }
  };

  const handleCreateUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserActionNotice(null);

    const cleanEmail = newEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setUserActionNotice({
        ok: false,
        text: 'Masukkan alamat email Google resmi yang valid (contoh: nama@gmail.com).',
      });
      return;
    }

    setUserSubmitting(true);
    try {
      await onCreateUser({
        email: cleanEmail,
        namaLengkap: newNama.trim(),
        jabatan: newJabatan.trim(),
        nip: newNip.trim() || undefined,
        role: newRole,
      });
      setUserActionNotice({
        ok: true,
        text: `Email Google ${cleanEmail} berhasil ditambahkan sebagai ${newRole}. Pengguna kini dapat langsung masuk menggunakan tombol Masuk dengan Akun Google Resmi.`,
      });
      setNewEmail('');
      setNewNama('');
      setNewJabatan('');
      setNewNip('');
      setNewRole('PIMPINAN');
      setShowNewUserForm(false);
    } catch (err) {
      setUserActionNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Gagal menambahkan akses pengguna baru.',
      });
    } finally {
      setUserSubmitting(false);
    }
  };

  const handleToggleActive = async (acc: UserAccount) => {
    setUserActionNotice(null);
    try {
      await onUpdateUser(acc.id, { aktif: !acc.aktif });
      setUserActionNotice({
        ok: true,
        text: `Status akses ${acc.email || acc.username} diperbarui menjadi ${
          !acc.aktif ? 'Aktif' : 'Nonaktif'
        }.`,
      });
    } catch (err) {
      setUserActionNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Gagal memperbarui status akun.',
      });
    }
  };

  const handleChangeRole = async (acc: UserAccount, nextRole: UserRole) => {
    if (acc.role === nextRole) return;
    setUserActionNotice(null);
    try {
      await onUpdateUser(acc.id, { role: nextRole });
      setUserActionNotice({
        ok: true,
        text: `Peran akses ${acc.email || acc.username} diubah menjadi ${nextRole}.`,
      });
    } catch (err) {
      setUserActionNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Gagal mengubah peran pengguna.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSave} className="space-y-6">
        {/* Persistence Notice */}
        <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs sm:text-sm text-slate-900">
          <div className="flex items-start gap-3">
            <Database className="mt-0.5 h-5 w-5 shrink-0 text-[#1565D8]" />
            <div>
              <div className="font-bold text-[#0A2558]">
                Status Penyimpanan Cloud &amp; Keamanan Data
              </div>
              <p className="mt-1 leading-relaxed text-slate-700">
                {draft.integration.provider === 'browser-temp'
                  ? 'Data snapshot anggaran, pengaturan, daftar izin email Google, dan log audit tersimpan aman pada Google Cloud Firestore dengan otentikasi Google Sign-In dan aturan keamanan berbasis peran (mendukung penuh hosting statis).'
                  : `Cloud Firestore aktif bersama sinkronisasi eksternal (${draft.integration.provider}). Endpoint lokal atau jaringan privat diblokir otomatis demi keamanan.`}
              </p>
            </div>
          </div>
        </div>

        {/* Instansi & Signatory */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            Identitas Instansi &amp; Penandatangan Laporan
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="font-semibold text-slate-700">Nama Instansi</span>
              <input
                type="text"
                value={draft.instansi}
                onChange={(e) => setDraft({ ...draft, instansi: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-semibold text-slate-700">Tahun Anggaran Bawaan</span>
              <input
                type="number"
                value={draft.defaultTahun}
                onChange={(e) =>
                  setDraft({ ...draft, defaultTahun: Number(e.target.value) || 2026 })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block text-xs">
              <span className="font-semibold text-slate-700">
                Nama Penandatangan (Pengguna Anggaran)
              </span>
              <input
                type="text"
                value={draft.penandatanganNama}
                onChange={(e) => setDraft({ ...draft, penandatanganNama: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-semibold text-slate-700">NIP Penandatangan</span>
              <input
                type="text"
                value={draft.penandatanganNip}
                onChange={(e) => setDraft({ ...draft, penandatanganNip: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block text-xs sm:col-span-2">
              <span className="font-semibold text-slate-700">Jabatan Penandatangan</span>
              <input
                type="text"
                value={draft.penandatanganJabatan}
                onChange={(e) => setDraft({ ...draft, penandatanganJabatan: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
          </div>
        </section>

        {/* Thresholds */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">
            Ambang Batas Klasifikasi Status Subkegiatan
          </h2>
          <p className="text-xs text-slate-500">
            Subkegiatan dengan serapan 0% otomatis berstatus Belum Terealisasi (Merah). Nilai di
            atas 0% dan di bawah ambang batas di bawah ini berstatus Realisasi Rendah (Oranye).
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 max-w-xl">
            <label className="block text-xs">
              <span className="font-semibold text-slate-700">
                Batas Minimum Realisasi Baik (%)
              </span>
              <input
                type="number"
                min={5}
                max={95}
                value={draft.thresholds.rendahMaxPercent}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    thresholds: {
                      ...draft.thresholds,
                      rendahMaxPercent: Math.max(5, Math.min(95, Number(e.target.value) || 50)),
                    },
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block text-xs">
              <span className="font-semibold text-slate-700">
                Target Serapan Peringatan Kegiatan (%)
              </span>
              <input
                type="number"
                min={10}
                max={100}
                value={draft.thresholds.targetSerapanPercent ?? 75}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    thresholds: {
                      ...draft.thresholds,
                      targetSerapanPercent: Math.max(
                        10,
                        Math.min(100, Number(e.target.value) || 75)
                      ),
                    },
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
              />
            </label>
          </div>
        </section>

        {/* External Data Adapter */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Lapisan Integrasi Penyimpanan Eksternal (Opsional)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Opsional untuk mengirim salinan snapshot melalui HTTPS ke Google Spreadsheet /
                Google Apps Script Web App atau endpoint REST API instansi.
              </p>
            </div>
            <button
              type="button"
              disabled={isSyncing}
              onClick={handleTestSync}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              <CloudUpload className="h-4 w-4" />
              <span>{isSyncing ? 'Mengirim...' : 'Uji Sinkronisasi Snapshot Aktif'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="font-semibold text-slate-700">Penyedia Penyimpanan</span>
              <select
                value={draft.integration.provider}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    integration: {
                      ...draft.integration,
                      provider: e.target.value as StorageProviderType,
                    },
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="browser-temp">Cloud Firestore Terproteksi (Bawaan)</option>
                <option value="gas-webhook">Google Apps Script / Google Spreadsheet Webhook</option>
                <option value="rest-api">Backend REST API Instansi</option>
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-slate-700">URL Endpoint Web App / API</span>
              <input
                type="url"
                value={draft.integration.endpointUrl}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    integration: { ...draft.integration, endpointUrl: e.target.value },
                  })
                }
                placeholder="https://script.google.com/macros/s/.../exec"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-slate-700">
                ID Google Spreadsheet (Opsional)
              </span>
              <input
                type="text"
                value={draft.integration.spreadsheetId}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    integration: { ...draft.integration, spreadsheetId: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-slate-700">Nama Sheet Tujuan</span>
              <input
                type="text"
                value={draft.integration.sheetName}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    integration: { ...draft.integration, sheetName: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.integration.autoSyncOnImport}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  integration: { ...draft.integration, autoSyncOnImport: e.target.checked },
                })
              }
              className="rounded border-slate-300"
            />
            <span>Kirim otomatis ke endpoint eksternal setiap kali impor Excel selesai</span>
          </label>

          {syncNotice && (
            <div
              className={`rounded-lg border p-3 text-xs ${
                syncNotice.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-amber-200 bg-amber-50 text-amber-900'
              }`}
            >
              {syncNotice.text}
            </div>
          )}
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {saveNotice ? (
            <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              <span>{saveNotice}</span>
            </div>
          ) : saveError ? (
            <div className="inline-flex items-center gap-2 text-xs font-medium text-red-700">
              <AlertCircle className="h-4 w-4" />
              <span>{saveError}</span>
            </div>
          ) : (
            <div />
          )}
          <button
            type="submit"
            disabled={savingConfig}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F1E36] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#172B4D] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{savingConfig ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
          </button>
        </div>
      </form>

      {/* Google-Email Allowlist & RBAC Management */}
      <section
        id="manajemen-akun"
        className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Manajemen Akun Google &amp; Hak Akses Pengguna
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Daftarkan alamat email Google resmi untuk akun Pimpinan (pantau realisasi{' '}
              <em>read-only</em>) maupun Admin Keuangan tambahan, serta aktif/nonaktifkan akses
              kapan saja.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowNewUserForm((prev) => !prev);
              setUserActionNotice(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F52B8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0A3D8F]"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>{showNewUserForm ? 'Tutup Form' : 'Tambah Email Pengguna'}</span>
          </button>
        </div>

        {userActionNotice && (
          <div
            className={`flex items-start gap-2 rounded-lg border p-3 text-xs ${
              userActionNotice.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-900'
            }`}
          >
            {userActionNotice.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            )}
            <span>{userActionNotice.text}</span>
          </div>
        )}

        {showNewUserForm && (
          <form
            onSubmit={handleCreateUserSubmit}
            className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-3"
          >
            <div className="text-xs font-bold text-[#0A2558]">
              Daftarkan Email Google Pengguna Resmi
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="block text-xs">
                <span className="font-semibold text-slate-700">Email Google Resmi *</span>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="mis. kepala.bapperida@gmail.com"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-slate-700">Nama Lengkap *</span>
                <input
                  type="text"
                  required
                  value={newNama}
                  onChange={(e) => setNewNama(e.target.value)}
                  placeholder="mis. HILDEGARDIS M. KASI, S.IP., MPA"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-slate-700">Jabatan *</span>
                <input
                  type="text"
                  required
                  value={newJabatan}
                  onChange={(e) => setNewJabatan(e.target.value)}
                  placeholder="mis. Kepala BAPPERIDA"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-slate-700">NIP (Opsional)</span>
                <input
                  type="text"
                  value={newNip}
                  onChange={(e) => setNewNip(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs tabular-nums"
                />
              </label>
              <label className="block text-xs sm:col-span-2">
                <span className="font-semibold text-slate-700">Peran Hak Akses</span>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="PIMPINAN">PIMPINAN (Pantau Realisasi &amp; Laporan — Read-Only)</option>
                  <option value="ADMIN">ADMIN (Akses Penuh Kelola Data &amp; Pengguna)</option>
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewUserForm(false)}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={userSubmitting}
                className="rounded-lg bg-[#0F1E36] px-4 py-2 text-xs font-semibold text-white hover:bg-[#172B4D] disabled:opacity-60"
              >
                {userSubmitting ? 'Menyimpan...' : 'Simpan & Aktifkan Akses'}
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-semibold text-slate-600">
              <tr>
                <th className="px-3.5 py-2.5">Nama &amp; Email Google</th>
                <th className="px-3.5 py-2.5">Jabatan</th>
                <th className="px-3.5 py-2.5">Peran</th>
                <th className="px-3.5 py-2.5">Status Verifikasi</th>
                <th className="px-3.5 py-2.5 text-right">Aksi Akses</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {accounts.map((acc) => {
                const isSelf = acc.id === currentUserId;
                const isPrimaryAdmin =
                  (acc.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
                const locked = isSelf || isPrimaryAdmin;
                return (
                  <tr key={acc.id}>
                    <td className="px-3.5 py-2.5">
                      <div className="font-bold text-slate-900">{acc.namaLengkap}</div>
                      <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                        <Mail className="h-3 w-3 shrink-0" />
                        <span>{acc.email || acc.username}</span>
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">{acc.jabatan}</td>
                    <td className="px-3.5 py-2.5">
                      {locked ? (
                        <span
                          className={`inline-flex rounded px-2 py-0.5 text-[11px] font-bold ${
                            acc.role === 'ADMIN'
                              ? 'bg-[#0F1E36] text-white'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {acc.role}
                        </span>
                      ) : (
                        <select
                          aria-label={`Ubah peran ${acc.namaLengkap}`}
                          value={acc.role}
                          onChange={(e) =>
                            void handleChangeRole(acc, e.target.value as UserRole)
                          }
                          className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800"
                        >
                          <option value="PIMPINAN">PIMPINAN</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5">
                      {acc.boundUid || acc.uid ? (
                        <span className="text-emerald-700 font-semibold">
                          Terverifikasi Google
                        </span>
                      ) : (
                        <span className="text-amber-700 font-semibold">
                          Menunggu Login Pertama
                        </span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={locked}
                        title={
                          locked
                            ? 'Akun Administrator utama / sesi aktif tidak dapat dinonaktifkan'
                            : 'Ubah status aktif akses'
                        }
                        onClick={() => void handleToggleActive(acc)}
                        className={`rounded border px-2.5 py-1 text-xs font-semibold ${
                          acc.aktif
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            : 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                        } disabled:opacity-50`}
                      >
                        {acc.aktif ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Security & Access Audit Log */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-[#0F52B8]" />
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Log Audit Keamanan &amp; Aktivitas Sesi
            </h2>
            <p className="text-xs text-slate-500">
              Rekaman otomatis aktivitas masuk Google, pengelolaan izin akses, dan pembaruan data
              keuangan (khusus Administrator).
            </p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200 max-h-80 overflow-y-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-semibold text-slate-600 sticky top-0">
              <tr>
                <th className="px-3.5 py-2.5">Waktu</th>
                <th className="px-3.5 py-2.5">Peristiwa</th>
                <th className="px-3.5 py-2.5">Pengguna</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {securityLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3.5 py-6 text-center text-slate-500">
                    Belum ada catatan audit keamanan terekam.
                  </td>
                </tr>
              ) : (
                securityLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-3.5 py-2 text-slate-600 tabular-nums whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString('id-ID')}
                    </td>
                    <td className="px-3.5 py-2 font-mono text-[11px] font-semibold text-slate-800 whitespace-nowrap">
                      {log.eventType}
                    </td>
                    <td className="px-3.5 py-2 text-slate-800 font-medium">{log.username}</td>
                    <td className="px-3.5 py-2 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded px-2 py-0.5 text-[10px] font-bold ${
                          log.status === 'BERHASIL'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-red-50 text-red-700 border border-red-200'
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td className="px-3.5 py-2 text-slate-600">{log.detail}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
