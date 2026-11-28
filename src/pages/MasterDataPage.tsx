import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { OFFICIAL_PROGRAMS } from '../config/appConfig';
import { formatPercent, formatRupiah } from '../services/calculationService';
import { DashboardSummary, Snapshot } from '../types/budget';

interface MasterDataPageProps {
  summary: DashboardSummary;
  activeSnapshot: Snapshot | null;
}

type MasterTab = 'program' | 'kegiatan' | 'subkegiatan' | 'rekening' | 'sumber-dana';

export const MasterDataPage: React.FC<MasterDataPageProps> = ({ summary, activeSnapshot }) => {
  const [activeTab, setActiveTab] = useState<MasterTab>('program');
  const [searchTerm, setSearchTerm] = useState('');

  const q = searchTerm.trim().toLowerCase();

  const uniqueRekening = useMemo(() => {
    const map = new Map<
      string,
      { kodeRekening: string; uraian: string; count: number; totalPagu: number; totalRealisasi: number }
    >();
    for (const r of activeSnapshot?.records ?? []) {
      const existing = map.get(r.kodeRekening);
      if (!existing) {
        map.set(r.kodeRekening, {
          kodeRekening: r.kodeRekening,
          uraian: r.uraian,
          count: 1,
          totalPagu: r.paguPerubahan,
          totalRealisasi: r.totalRealisasi,
        });
      } else {
        existing.count += 1;
        existing.totalPagu += r.paguPerubahan;
        existing.totalRealisasi += r.totalRealisasi;
      }
    }
    return Array.from(map.values()).sort((a, b) => a.kodeRekening.localeCompare(b.kodeRekening));
  }, [activeSnapshot]);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { id: 'program', label: `Program Resmi (${OFFICIAL_PROGRAMS.length})` },
                { id: 'kegiatan', label: `Kegiatan (${summary.kegiatan.length})` },
                { id: 'subkegiatan', label: `Subkegiatan (${summary.subkegiatan.length})` },
                { id: 'rekening', label: `Kode Rekening (${uniqueRekening.length})` },
                { id: 'sumber-dana', label: `Sumber Dana (${summary.sumberDana.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari kode atau nama..."
              className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-xs sm:text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
          {activeTab === 'program' && (
            <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-3.5 py-2.5">Kode Program</th>
                  <th className="px-3.5 py-2.5">Nama Program Resmi (Sesuai Kertas Kerja)</th>
                  <th className="px-3.5 py-2.5 text-right">Kegiatan</th>
                  <th className="px-3.5 py-2.5 text-right">Subkegiatan</th>
                  <th className="px-3.5 py-2.5 text-right">Pagu Perubahan</th>
                  <th className="px-3.5 py-2.5 text-right">Realisasi SPJ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {summary.programs
                  .filter(
                    (p) =>
                      !q ||
                      p.programKode.toLowerCase().includes(q) ||
                      p.programNama.toLowerCase().includes(q)
                  )
                  .map((p) => (
                    <tr key={p.programKode} className="hover:bg-slate-50">
                      <td className="px-3.5 py-3 font-mono font-semibold text-slate-800 whitespace-nowrap">
                        {p.programKode}
                      </td>
                      <td className="px-3.5 py-3 font-medium text-slate-900">{p.programNama}</td>
                      <td className="px-3.5 py-3 text-right tabular-nums text-slate-700">
                        {p.kegiatanCount}
                      </td>
                      <td className="px-3.5 py-3 text-right tabular-nums text-slate-700">
                        {p.subkegiatanCount}
                      </td>
                      <td className="px-3.5 py-3 text-right font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                        {formatRupiah(p.paguAnggaran)}
                      </td>
                      <td className="px-3.5 py-3 text-right font-semibold tabular-nums text-blue-700 whitespace-nowrap">
                        {formatRupiah(p.totalRealisasi)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}

          {activeTab === 'kegiatan' && (
            <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-3.5 py-2.5">Kode Kegiatan</th>
                  <th className="px-3.5 py-2.5">Nama Kegiatan &amp; Program</th>
                  <th className="px-3.5 py-2.5 text-right">Subkegiatan</th>
                  <th className="px-3.5 py-2.5 text-right">Pagu Perubahan</th>
                  <th className="px-3.5 py-2.5 text-right">Realisasi SPJ</th>
                  <th className="px-3.5 py-2.5 text-right">Serapan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {summary.kegiatan
                  .filter(
                    (k) =>
                      !q ||
                      k.kegiatanKode.toLowerCase().includes(q) ||
                      k.kegiatanNama.toLowerCase().includes(q)
                  )
                  .map((k) => (
                    <tr key={k.key} className="hover:bg-slate-50">
                      <td className="px-3.5 py-2.5 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {k.kegiatanKode}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="font-medium text-slate-900">{k.kegiatanNama}</div>
                        <div className="text-[11px] text-slate-500">{k.programNama}</div>
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700">
                        {k.subkegiatanCount}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {formatRupiah(k.paguAnggaran)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums font-medium text-blue-700 whitespace-nowrap">
                        {formatRupiah(k.totalRealisasi)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatPercent(k.persentaseRealisasi)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}

          {activeTab === 'subkegiatan' && (
            <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-3.5 py-2.5">Kode Subkegiatan</th>
                  <th className="px-3.5 py-2.5">Nama Subkegiatan</th>
                  <th className="px-3.5 py-2.5 text-right">Pos Rekening</th>
                  <th className="px-3.5 py-2.5 text-right">Pagu Perubahan</th>
                  <th className="px-3.5 py-2.5 text-right">Realisasi SPJ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {summary.subkegiatan
                  .filter(
                    (s) =>
                      !q ||
                      s.subkegiatanKode.toLowerCase().includes(q) ||
                      s.subkegiatanNama.toLowerCase().includes(q)
                  )
                  .map((s) => (
                    <tr key={s.key} className="hover:bg-slate-50">
                      <td className="px-3.5 py-2.5 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {s.subkegiatanKode}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="font-medium text-slate-900">{s.subkegiatanNama}</div>
                        <div className="text-[11px] text-slate-500">{s.kegiatanNama}</div>
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700">
                        {s.jumlahRekening}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {formatRupiah(s.paguAnggaran)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums font-medium text-blue-700 whitespace-nowrap">
                        {formatRupiah(s.totalRealisasi)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}

          {activeTab === 'rekening' && (
            <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-3.5 py-2.5">Kode Rekening</th>
                  <th className="px-3.5 py-2.5">Uraian Belanja</th>
                  <th className="px-3.5 py-2.5 text-right">Kemunculan</th>
                  <th className="px-3.5 py-2.5 text-right">Total Pagu</th>
                  <th className="px-3.5 py-2.5 text-right">Total Realisasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {uniqueRekening
                  .filter(
                    (r) =>
                      !q ||
                      r.kodeRekening.toLowerCase().includes(q) ||
                      r.uraian.toLowerCase().includes(q)
                  )
                  .map((r) => (
                    <tr key={r.kodeRekening} className="hover:bg-slate-50">
                      <td className="px-3.5 py-2.5 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {r.kodeRekening}
                      </td>
                      <td className="px-3.5 py-2.5 font-medium text-slate-900">{r.uraian}</td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700">
                        {r.count}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {formatRupiah(r.totalPagu)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums font-medium text-blue-700 whitespace-nowrap">
                        {formatRupiah(r.totalRealisasi)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}

          {activeTab === 'sumber-dana' && (
            <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-3.5 py-2.5">Sumber Dana</th>
                  <th className="px-3.5 py-2.5 text-right">Pos Rekening</th>
                  <th className="px-3.5 py-2.5 text-right">Pagu Perubahan</th>
                  <th className="px-3.5 py-2.5 text-right">Realisasi SPJ</th>
                  <th className="px-3.5 py-2.5 text-right">Persentase</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {summary.sumberDana
                  .filter((sd) => !q || sd.sumberDana.toLowerCase().includes(q))
                  .map((sd) => (
                    <tr key={sd.sumberDana} className="hover:bg-slate-50">
                      <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                        {sd.sumberDana}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700">
                        {sd.jumlahRekening}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {formatRupiah(sd.paguAnggaran)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums font-medium text-blue-700 whitespace-nowrap">
                        {formatRupiah(sd.totalRealisasi)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatPercent(sd.persentaseRealisasi)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
