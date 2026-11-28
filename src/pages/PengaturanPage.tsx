import React, { useState } from 'react';
import { CheckCircle2, CloudUpload, Database, Save } from 'lucide-react';
import { syncSnapshotToExternalBackend } from '../services/dataService';
import { AppConfig, Snapshot, StorageProviderType, UserAccount } from '../types/budget';

interface PengaturanPageProps {
  config: AppConfig;
  onSaveConfig: (next: AppConfig) => void;
  accounts: UserAccount[];
  onSaveAccounts: (next: UserAccount[]) => void;
  activeSnapshot: Snapshot | null;
}

export const PengaturanPage: React.FC<PengaturanPageProps> = ({
  config,
  onSaveConfig,
  accounts,
  onSaveAccounts,
  activeSnapshot,
}) => {
  const [draft, setDraft] = useState<AppConfig>(config);
  const [saveNotice, setSaveNotice] = useState('');
  const [syncNotice, setSyncNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveConfig(draft);
    setSaveNotice('Pengaturan aplikasi dan ambang batas berhasil disimpan pada sesi lokal.');
  };

  const handleTestSync = async () => {
    if (!activeSnapshot) return;
    setIsSyncing(true);
    setSyncNotice(null);
    const res = await syncSnapshotToExternalBackend(activeSnapshot, draft);
    setIsSyncing(false);
    setSyncNotice({ ok: res.ok, text: res.message });
    if (res.ok && res.syncedAt) {
      const updated = {
        ...draft,
        integration: {
          ...draft.integration,
          lastSyncAt: res.syncedAt,
          lastSyncMessage: res.message,
        },
      };
      setDraft(updated);
      onSaveConfig(updated);
    }
  };

  const toggleAccountActive = (id: string) => {
    const updated = accounts.map((a) => (a.id === id ? { ...a, aktif: !a.aktif } : a));
    onSaveAccounts(updated);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Honest Persistence Notice */}
      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs sm:text-sm text-amber-950">
        <div className="flex items-start gap-3">
          <Database className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <div className="font-bold">Status Penyimpanan Data</div>
            <p className="mt-1 leading-relaxed text-amber-900">
              {draft.integration.provider === 'browser-temp'
                ? 'Saat ini aplikasi menggunakan penyimpanan sementara di browser (localStorage). Data akan bertahan selama cache browser tidak dibersihkan, namun belum tersimpan permanen di server atau Google Spreadsheet hingga endpoint eksternal dikonfigurasi di bawah ini.'
                : `Mode sinkronisasi eksternal aktif (${draft.integration.provider}). Pastikan endpoint tujuan aktif dan mengizinkan permintaan CORS JSON POST.`}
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
            <span className="font-semibold text-slate-700">Nama Penandatangan (Pengguna Anggaran)</span>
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
          Subkegiatan dengan serapan 0% otomatis berstatus Belum Terealisasi (Merah). Nilai di atas
          0% dan di bawah ambang batas di bawah ini berstatus Realisasi Rendah (Oranye).
        </p>
        <div className="max-w-xs">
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
                    rendahMaxPercent: Math.max(5, Math.min(95, Number(e.target.value) || 50)),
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
              Lapisan Integrasi Penyimpanan Eksternal
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Siap dihubungkan ke Google Spreadsheet / Google Apps Script Web App atau backend REST
              API instansi.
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
              <option value="browser-temp">Penyimpanan Sementara Browser (LocalStorage)</option>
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
            <span className="font-semibold text-slate-700">ID Google Spreadsheet (Opsional)</span>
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

      {/* Local Access Accounts */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">
          Daftar Hak Akses Pengguna Pratinjau
        </h2>
        <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-left font-semibold text-slate-600">
              <tr>
                <th className="px-3.5 py-2.5">Nama Lengkap</th>
                <th className="px-3.5 py-2.5">Jabatan</th>
                <th className="px-3.5 py-2.5">Peran</th>
                <th className="px-3.5 py-2.5 text-right">Status Akun</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {accounts.map((acc) => (
                <tr key={acc.id}>
                  <td className="px-3.5 py-2.5 font-medium text-slate-900">{acc.namaLengkap}</td>
                  <td className="px-3.5 py-2.5 text-slate-600">{acc.jabatan}</td>
                  <td className="px-3.5 py-2.5 font-semibold text-slate-800">{acc.role}</td>
                  <td className="px-3.5 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => toggleAccountActive(acc.id)}
                      className="rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {acc.aktif ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {saveNotice ? (
          <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            <span>{saveNotice}</span>
          </div>
        ) : (
          <div />
        )}
        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-lg bg-[#0F1E36] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#172B4D]"
        >
          <Save className="h-4 w-4" />
          <span>Simpan Pengaturan</span>
        </button>
      </div>
    </form>
  );
};
