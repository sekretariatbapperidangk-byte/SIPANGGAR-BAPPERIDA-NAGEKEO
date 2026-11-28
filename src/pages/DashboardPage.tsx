import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Info,
  PieChart as PieChartIcon,
  Search,
  Target,
  TrendingUp,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BudgetProgressBar } from '../components/BudgetProgressBar';
import { KegiatanDetailModal } from '../components/KegiatanDetailModal';
import { KpiCard } from '../components/KpiCard';
import { StatusBadge } from '../components/StatusBadge';
import { SubkegiatanDetailModal } from '../components/SubkegiatanDetailModal';
import {
  FASE_PAGU_OPTIONS,
  OFFICIAL_PROGRAMS,
  PERIODE_OPTIONS,
} from '../config/appConfig';
import {
  formatCompactRupiah,
  formatPercent,
  formatRupiah,
} from '../services/calculationService';
import {
  AppConfig,
  DashboardSummary,
  FasePagu,
  ImportHistoryEntry,
  KegiatanSummary,
  NavPageId,
  PeriodMode,
  Snapshot,
  SubkegiatanStatus,
  SubkegiatanSummary,
  UserRole,
} from '../types/budget';

interface DashboardPageProps {
  summary: DashboardSummary;
  activeSnapshot: Snapshot | null;
  history: ImportHistoryEntry[];
  config: AppConfig;
  userRole: UserRole;
  selectedFasePagu: FasePagu;
  selectedPeriod: PeriodMode;
  onChangePeriod: (period: PeriodMode) => void;
  selectedProgramKode: string;
  onChangeProgramKode: (kode: string) => void;
  selectedSumberDana: string;
  onChangeSumberDana: (sd: string) => void;
  sumberDanaOptions: string[];
  peringatanOpen: boolean;
  onTogglePeringatan: (open?: boolean) => void;
  onNavigate: (page: NavPageId) => void;
}

const PROGRAM_DONUT_COLORS = ['#1677F0', '#14AE68', '#F59E0B', '#8B5CF6'];

export const DashboardPage: React.FC<DashboardPageProps> = ({
  summary,
  activeSnapshot,
  history,
  config,
  userRole,
  selectedFasePagu,
  selectedPeriod,
  onChangePeriod,
  selectedProgramKode,
  onChangeProgramKode,
  selectedSumberDana,
  onChangeSumberDana,
  sumberDanaOptions,
  peringatanOpen,
  onTogglePeringatan,
  onNavigate,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | SubkegiatanStatus>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSubkeg, setSelectedSubkeg] = useState<SubkegiatanSummary | null>(null);
  const [selectedKegiatan, setSelectedKegiatan] = useState<KegiatanSummary | null>(null);
  const [showAllBelowTarget, setShowAllBelowTarget] = useState(false);
  const [kegiatanProgramFilter, setKegiatanProgramFilter] = useState<string>('ALL');
  const [showWarnings, setShowWarnings] = useState(false);

  const targetSerapanPercent = config.thresholds.targetSerapanPercent ?? 75;
  const faseLabel =
    FASE_PAGU_OPTIONS.find((f) => f.value === selectedFasePagu)?.label ?? 'Perubahan';

  const belowTargetAnalysis = useMemo(() => {
    const items = summary.kegiatan
      .filter((k) => k.paguAnggaran > 0 && k.persentaseRealisasi < targetSerapanPercent)
      .map((k) => {
        const targetNominal = k.paguAnggaran * (targetSerapanPercent / 100);
        const kurangKeTarget = Math.max(0, Math.round(targetNominal - k.totalRealisasi));
        return {
          kegiatan: k,
          kurangKeTarget,
          isBelum: k.persentaseRealisasi <= 0.0001,
        };
      })
      .sort((a, b) => a.kegiatan.persentaseRealisasi - b.kegiatan.persentaseRealisasi);

    const belumCount = items.filter((i) => i.isBelum).length;
    const rendahCount = items.length - belumCount;
    const totalShortfall = items.reduce((acc, i) => acc + i.kurangKeTarget, 0);
    const onTargetCount = Math.max(0, summary.kegiatan.length - items.length);

    return {
      items,
      belumCount,
      rendahCount,
      totalShortfall,
      onTargetCount,
    };
  }, [summary.kegiatan, targetSerapanPercent]);

  const displayedBelowTarget = showAllBelowTarget
    ? belowTargetAnalysis.items
    : belowTargetAnalysis.items.slice(0, 3);

  const filteredSubkegiatan = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return summary.subkegiatan.filter((sub) => {
      if (statusFilter !== 'ALL' && sub.status !== statusFilter) return false;
      if (!q) return true;
      return (
        sub.subkegiatanNama.toLowerCase().includes(q) ||
        sub.subkegiatanKode.toLowerCase().includes(q) ||
        sub.kegiatanNama.toLowerCase().includes(q) ||
        sub.programNama.toLowerCase().includes(q)
      );
    });
  }, [summary.subkegiatan, statusFilter, searchTerm]);

  const quarterlyChartData = useMemo(
    () =>
      summary.quarterly.points.map((pt) => ({
        name: pt.label,
        rentang: pt.rentangBulan,
        target: Math.round(pt.paguTargetTriwulan),
        realisasi: pt.realisasiTriwulan !== null ? Math.round(pt.realisasiTriwulan) : 0,
      })),
    [summary.quarterly.points]
  );

  const programDonutData = useMemo(
    () =>
      summary.programs.map((p, idx) => ({
        kode: p.programKode,
        nama: p.programNama,
        value: Math.max(0, p.totalRealisasi),
        pagu: p.paguAnggaran,
        sisa: p.sisaAnggaran,
        persen: p.persentaseRealisasi,
        color: PROGRAM_DONUT_COLORS[idx % PROGRAM_DONUT_COLORS.length],
      })),
    [summary.programs]
  );

  const kegiatanChartData = useMemo(() => {
    const pool =
      kegiatanProgramFilter === 'ALL'
        ? summary.kegiatan
        : summary.kegiatan.filter((k) => k.programKode === kegiatanProgramFilter);
    return [...pool]
      .sort((a, b) => b.paguAnggaran - a.paguAnggaran)
      .slice(0, 6)
      .map((k) => ({
        kode: k.kegiatanKode,
        fullNama: k.kegiatanNama,
        anggaran: k.paguAnggaran,
        realisasi: k.totalRealisasi,
      }));
  }, [summary.kegiatan, kegiatanProgramFilter]);

  const recentHistory = useMemo(() => history.slice(0, 4), [history]);

  return (
    <div className="space-y-5">
      {/* Row 1: 4 Vibrant Gradient KPI Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-[1.12fr_1.12fr_1.12fr_0.84fr]">
        <KpiCard
          title="Total Pagu Anggaran"
          value={formatRupiah(summary.totalPagu)}
          subtext={`Anggaran ${faseLabel} · ${summary.totalPrograms} Program Resmi`}
          accentTone="blue"
          icon={<Wallet className="h-5 w-5" />}
        />
        <KpiCard
          title="Total Realisasi SPJ"
          value={formatRupiah(summary.totalRealisasi)}
          subtext={`${summary.totalRekening} Rekening Belanja Terverifikasi`}
          accentTone="green"
          icon={<TrendingUp className="h-5 w-5" />}
        />
        <KpiCard
          title="Sisa Anggaran"
          value={formatRupiah(summary.totalSisa)}
          subtext="Pagu Aktif dikurangi Realisasi SPJ"
          accentTone="orange"
          icon={<PieChartIcon className="h-5 w-5" />}
        />
        <KpiCard
          title="Persentase Realisasi"
          value={formatPercent(summary.persentaseRealisasi)}
          subtext={`${summary.totalKegiatan} Kegiatan · ${summary.totalSubkegiatan} Subkegiatan`}
          accentTone="navy"
          icon={<Target className="h-5 w-5" />}
          progressPercent={summary.persentaseRealisasi}
        />
      </div>

      {/* Row 2: Peringatan Sistem Panel matching screenshot */}
      <section
        id="peringatan-sistem"
        className="overflow-hidden rounded-2xl border border-red-200 bg-white shadow-xs"
      >
        <div className="flex flex-col gap-3 bg-red-50/55 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-200 bg-white text-red-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-[#7F1D1D]">
                {belowTargetAnalysis.items.length > 0
                  ? `Peringatan Sistem: ${belowTargetAnalysis.items.length} Kegiatan Belum Terserap Sesuai Target (${targetSerapanPercent}%)`
                  : `Seluruh Kegiatan Telah Memenuhi Target Serapan (${targetSerapanPercent}%)`}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-red-900/90">
                <span>
                  {belowTargetAnalysis.belumCount} kegiatan belum terealisasi (0%)
                </span>
                <span aria-hidden="true" className="mx-1.5 text-red-300">
                  ·
                </span>
                <span>
                  {belowTargetAnalysis.rendahCount} kegiatan realisasi rendah (&lt;
                  {targetSerapanPercent}%)
                </span>
                <span aria-hidden="true" className="mx-1.5 text-red-300">
                  ·
                </span>
                <span className="font-semibold tabular-nums">
                  Kekurangan serapan ke target: {formatRupiah(belowTargetAnalysis.totalShortfall)}
                </span>
                <span aria-hidden="true" className="mx-1.5 text-red-300">
                  ·
                </span>
                <span>
                  {belowTargetAnalysis.onTargetCount} dari {summary.kegiatan.length} kegiatan sudah
                  sesuai target
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onTogglePeringatan(!peringatanOpen)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-900 hover:bg-red-50 whitespace-nowrap"
            >
              <span>{peringatanOpen ? 'Sembunyikan Daftar' : 'Tampilkan Daftar'}</span>
              {peringatanOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            {belowTargetAnalysis.items.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onTogglePeringatan(true);
                  setShowAllBelowTarget(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
              >
                <span>Tinjau Semua ({belowTargetAnalysis.items.length})</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {peringatanOpen && belowTargetAnalysis.items.length > 0 && (
          <div className="border-t border-red-100">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-xs">
                <thead className="bg-slate-50/70 text-left font-semibold text-slate-600">
                  <tr>
                    <th className="px-5 py-3 min-w-[290px]">
                      Prioritas Kegiatan Di Bawah Target
                    </th>
                    <th className="px-3 py-3 text-right whitespace-nowrap">Pagu Aktif</th>
                    <th className="px-3 py-3 text-right whitespace-nowrap">Realisasi</th>
                    <th className="px-3 py-3 text-right whitespace-nowrap">Capaian / Target</th>
                    <th className="px-3 py-3 text-right whitespace-nowrap">Kurang ke Target</th>
                    <th className="px-3 py-3 text-center whitespace-nowrap">Status</th>
                    <th className="px-5 py-3 text-right whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {displayedBelowTarget.map(({ kegiatan, kurangKeTarget, isBelum }) => (
                    <tr key={kegiatan.key} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-3">
                        <div className="font-bold text-slate-900">
                          <span className="font-mono text-[#1565D8] mr-1.5">
                            {kegiatan.kegiatanKode}
                          </span>
                          <span className="uppercase">{kegiatan.kegiatanNama}</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 truncate max-w-[440px]">
                          {kegiatan.programNama} · {kegiatan.subkegiatanCount} subkegiatan
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatRupiah(kegiatan.paguAnggaran)}
                      </td>
                      <td className="px-3 py-3 text-right font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                        {formatRupiah(kegiatan.totalRealisasi)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">
                        <span
                          className={`font-bold ${
                            isBelum ? 'text-red-600' : 'text-amber-700'
                          }`}
                        >
                          {kegiatan.persentaseRealisasi.toLocaleString('id-ID', {
                            minimumFractionDigits: 1,
                            maximumFractionDigits: 1,
                          })}
                          %
                        </span>
                        <span className="text-slate-400"> / {targetSerapanPercent}%</span>
                      </td>
                      <td className="px-3 py-3 text-right font-bold text-red-700 tabular-nums whitespace-nowrap">
                        {formatRupiah(kurangKeTarget)}
                      </td>
                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        {isBelum ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-700">
                            <XCircle className="h-3 w-3" />
                            <span>Belum (0%)</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                            <AlertTriangle className="h-3 w-3" />
                            <span>Rendah</span>
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedKegiatan(kegiatan)}
                          className="inline-flex items-center gap-1 font-semibold text-[#1565D8] hover:underline"
                        >
                          <span>Periksa</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-2.5 text-xs">
              <span className="text-slate-500">
                Menampilkan {displayedBelowTarget.length} prioritas teratas dari{' '}
                {belowTargetAnalysis.items.length} kegiatan yang belum memenuhi target{' '}
                {targetSerapanPercent}%.
              </span>
              {belowTargetAnalysis.items.length > 3 && (
                <button
                  type="button"
                  onClick={() => setShowAllBelowTarget((prev) => !prev)}
                  className="font-semibold text-[#1565D8] hover:underline"
                >
                  {showAllBelowTarget
                    ? 'Tampilkan 3 prioritas teratas'
                    : `Lihat seluruh ${belowTargetAnalysis.items.length} kegiatan`}
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Filter & Periode Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 min-w-0">
          <span className="font-semibold text-slate-800 truncate">
            {activeSnapshot?.fileName ?? 'Belum ada kertas kerja'}
          </span>
          <span aria-hidden="true">·</span>
          <span>{activeSnapshot?.periodeLabel ?? '-'}</span>
          <span aria-hidden="true">·</span>
          <span className="text-slate-500">
            {config.integration.provider === 'browser-temp'
              ? 'Penyimpanan sementara browser'
              : `Sinkron ${config.integration.provider}`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedPeriod}
            onChange={(e) => onChangePeriod(e.target.value as PeriodMode)}
            aria-label="Filter Periode Triwulan"
            className="max-w-[205px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            {PERIODE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={selectedProgramKode}
            onChange={(e) => onChangeProgramKode(e.target.value)}
            aria-label="Filter Program Resmi"
            className="max-w-[220px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            <option value="ALL">Semua Program (4 Program Resmi)</option>
            {OFFICIAL_PROGRAMS.map((p) => (
              <option key={p.kode} value={p.kode}>
                {p.kode} — {p.nama}
              </option>
            ))}
          </select>

          <select
            value={selectedSumberDana}
            onChange={(e) => onChangeSumberDana(e.target.value)}
            aria-label="Filter Sumber Dana"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            <option value="ALL">Semua Sumber Dana</option>
            {sumberDanaOptions.map((sd) => (
              <option key={sd} value={sd}>
                {sd}
              </option>
            ))}
          </select>

          {userRole === 'ADMIN' && (
            <button
              type="button"
              onClick={() => onNavigate('import-excel')}
              className="rounded-xl bg-[#1565D8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0F52B8] whitespace-nowrap"
            >
              + Import Excel
            </button>
          )}
        </div>
      </div>

      {/* Validation Alert Strip (only if rekening warnings exist) */}
      {summary.validationWarnings.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-950">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
              <span>
                {summary.validationWarnings.length} catatan validasi data rekening terdeteksi pada
                kertas kerja aktif.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowWarnings((prev) => !prev)}
              className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              {showWarnings ? 'Sembunyikan' : 'Lihat Catatan'}
            </button>
          </div>
          {showWarnings && (
            <ul className="mt-2.5 space-y-1 border-t border-amber-200 pt-2">
              {summary.validationWarnings.slice(0, 8).map((w) => (
                <li key={w.id}>
                  <span className="font-mono font-semibold">{w.kodeRekening || '-'}</span> ·{' '}
                  {w.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Row 3: Quarterly BarChart + Program Donut Chart */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-stretch">
        <section className="xl:col-span-6 flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#1565D8]">
                <BarChart3 className="h-4 w-4" />
              </div>
              <h2 className="text-base font-bold text-[#0A2558]">
                Realisasi Anggaran per Triwulan
              </h2>
            </div>

            <div className="flex items-center gap-4 text-xs font-semibold text-slate-700">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#1677F0]" />
                Anggaran
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#14AE68]" />
                Realisasi
              </span>
            </div>
          </div>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={quarterlyChartData}
                margin={{ top: 18, right: 10, left: 0, bottom: 4 }}
                barGap={6}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#334155', fontSize: 12, fontWeight: 600 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v: number) =>
                    v >= 1_000_000_000
                      ? `${(v / 1_000_000_000).toFixed(1)}M`
                      : v >= 1_000_000
                      ? `${Math.round(v / 1_000_000)}Jt`
                      : String(v)
                  }
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={52}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    formatRupiah(Number(value) || 0),
                    name === 'target' ? 'Target Anggaran' : 'Realisasi SPJ',
                  ]}
                  contentStyle={{
                    borderRadius: '10px',
                    borderColor: '#CBD5E1',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="target" fill="#1677F0" radius={[6, 6, 0, 0]} maxBarSize={38}>
                  <LabelList
                    dataKey="target"
                    position="top"
                    formatter={(v: unknown) => {
                      const num = Number(v) || 0;
                      return num >= 1_000_000_000
                        ? `${(num / 1_000_000_000).toFixed(2)}M`
                        : `${Math.round(num / 1_000_000)}Jt`;
                    }}
                    style={{ fill: '#0F172A', fontSize: 10, fontWeight: 700 }}
                  />
                </Bar>
                <Bar dataKey="realisasi" fill="#14AE68" radius={[6, 6, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div
            className={`mt-3 flex items-start gap-2.5 rounded-xl border p-3 text-xs leading-relaxed ${
              summary.quarterly.isHistoryComplete
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-blue-200 bg-blue-50/70 text-blue-950'
            }`}
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1565D8]" />
            <div className="flex-1">
              <span className="font-semibold">
                {summary.quarterly.isHistoryComplete
                  ? 'Historis Triwulan I–IV Lengkap: '
                  : 'Keterangan Data Triwulan: '}
              </span>
              <span>{summary.quarterly.message}</span>
            </div>
          </div>
        </section>

        {/* Right: Realisasi per Program (Donut Chart + Verbatim 4 Official Programs) */}
        <section className="xl:col-span-6 flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#1565D8]">
                <PieChartIcon className="h-4 w-4" />
              </div>
              <h2 className="text-base font-bold text-[#0A2558]">Realisasi per Program</h2>
            </div>
            <span className="text-xs text-slate-500">4 Program Resmi</span>
          </div>

          <div className="mt-4 flex flex-1 flex-col items-center gap-5 sm:flex-row">
            <div className="relative h-56 w-56 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={programDonutData}
                    dataKey="value"
                    nameKey="nama"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={94}
                    paddingAngle={2}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  >
                    {programDonutData.map((entry) => (
                      <Cell key={entry.kode} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(
                      value: unknown,
                      _name: unknown,
                      item: { payload?: { kode?: string; persen?: number } }
                    ) => [
                      `${formatRupiah(Number(value) || 0)} (${formatPercent(
                        item?.payload?.persen ?? 0
                      )})`,
                      item?.payload?.kode ?? 'Realisasi',
                    ]}
                    contentStyle={{
                      borderRadius: '10px',
                      borderColor: '#CBD5E1',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <div className="text-2xl font-extrabold text-[#0A2558] tabular-nums">
                  {formatPercent(summary.persentaseRealisasi)}
                </div>
                <div className="text-[11px] font-medium text-slate-500">Total Realisasi</div>
              </div>
            </div>

            <div className="w-full flex-1 space-y-3">
              {programDonutData.map((p) => (
                <div
                  key={p.kode}
                  className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2.5 last:border-b-0 last:pb-0"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className="mt-1 h-3 w-3 shrink-0 rounded-xs"
                      style={{ backgroundColor: p.color }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 leading-snug">
                        {p.nama}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                        Pagu {formatCompactRupiah(p.pagu)} · Realisasi{' '}
                        {formatCompactRupiah(p.value)}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-extrabold text-sm text-[#0A2558] tabular-nums whitespace-nowrap shrink-0">
                    {formatPercent(p.persen)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Row 4: Monitoring Subkegiatan + Detail Realisasi per Kegiatan */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-stretch">
        <section className="xl:col-span-7 flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <h2 className="text-base font-bold text-[#0A2558]">Monitoring Subkegiatan</h2>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('monitoring-subkegiatan')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1565D8] hover:underline whitespace-nowrap"
            >
              <span>Lihat Semua</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() =>
                setStatusFilter((prev) =>
                  prev === 'BELUM_TEREALISASI' ? 'ALL' : 'BELUM_TEREALISASI'
                )
              }
              className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                statusFilter === 'BELUM_TEREALISASI'
                  ? 'border-red-400 bg-red-100/80'
                  : 'border-red-100 bg-red-50/75 hover:bg-red-100/60'
              }`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-500 text-white">
                <XCircle className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xl font-extrabold text-slate-900 tabular-nums leading-none">
                  {summary.statusCounts.belumTerealisasi}
                </div>
                <div className="mt-1 text-xs font-medium text-slate-700">Belum Terealisasi</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter((prev) => (prev === 'RENDAH' ? 'ALL' : 'RENDAH'))}
              className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                statusFilter === 'RENDAH'
                  ? 'border-amber-400 bg-amber-100/80'
                  : 'border-amber-100 bg-amber-50/80 hover:bg-amber-100/60'
              }`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xl font-extrabold text-slate-900 tabular-nums leading-none">
                  {summary.statusCounts.rendah}
                </div>
                <div className="mt-1 text-xs font-medium text-slate-700">
                  Realisasi Rendah (&lt; {config.thresholds.rendahMaxPercent}%)
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter((prev) => (prev === 'BAIK' ? 'ALL' : 'BAIK'))}
              className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                statusFilter === 'BAIK'
                  ? 'border-emerald-400 bg-emerald-100/80'
                  : 'border-emerald-100 bg-emerald-50/80 hover:bg-emerald-100/60'
              }`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xl font-extrabold text-slate-900 tabular-nums leading-none">
                  {summary.statusCounts.baik}
                </div>
                <div className="mt-1 text-xs font-medium text-slate-700">
                  Realisasi Baik (&ge; {config.thresholds.rendahMaxPercent}%)
                </div>
              </div>
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari subkegiatan atau kegiatan..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              Menampilkan {Math.min(filteredSubkegiatan.length, 6)} dari{' '}
              {filteredSubkegiatan.length} subkegiatan
            </div>
          </div>

          <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 w-9">No</th>
                  <th className="px-3 py-2.5 min-w-[210px]">Program / Kegiatan / Subkegiatan</th>
                  <th className="px-3 py-2.5 text-right">Pagu (Rp)</th>
                  <th className="px-3 py-2.5 text-right">Realisasi (Rp)</th>
                  <th className="px-3 py-2.5 min-w-[110px]">% Realisasi</th>
                  <th className="px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredSubkegiatan.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      Tidak ada subkegiatan yang sesuai filter saat ini.
                    </td>
                  </tr>
                ) : (
                  filteredSubkegiatan.slice(0, 6).map((sub, idx) => (
                    <tr
                      key={sub.key}
                      onClick={() => setSelectedSubkeg(sub)}
                      className="cursor-pointer hover:bg-blue-50/40 transition-colors"
                    >
                      <td className="px-3 py-2.5 text-slate-500 tabular-nums">{idx + 1}</td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900 line-clamp-1">
                          {sub.subkegiatanNama}
                        </div>
                        <div className="text-[11px] text-slate-500 line-clamp-1">
                          {sub.subkegiatanKode} · {sub.programNama}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-medium text-slate-900 tabular-nums whitespace-nowrap">
                        {formatRupiah(sub.paguAnggaran)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-medium text-blue-700 tabular-nums whitespace-nowrap">
                        {formatRupiah(sub.totalRealisasi)}
                      </td>
                      <td className="px-3 py-2.5">
                        <BudgetProgressBar
                          percent={sub.persentaseRealisasi}
                          rendahMaxPercent={config.thresholds.rendahMaxPercent}
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={sub.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="xl:col-span-5 flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#1565D8]">
                <BarChart3 className="h-4 w-4" />
              </div>
              <h2 className="text-base font-bold text-[#0A2558]">
                Detail Realisasi per Kegiatan
              </h2>
            </div>

            <select
              value={kegiatanProgramFilter}
              onChange={(e) => setKegiatanProgramFilter(e.target.value)}
              aria-label="Filter Program untuk Grafik Kegiatan"
              className="max-w-[180px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800"
            >
              <option value="ALL">Semua Program</option>
              {OFFICIAL_PROGRAMS.map((p) => (
                <option key={p.kode} value={p.kode}>
                  {p.kode} — {p.nama}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-2 flex items-center justify-end gap-4 text-xs font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#1677F0]" />
              Anggaran
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#14AE68]" />
              Realisasi
            </span>
          </div>

          <div className="mt-2 flex-1 min-h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={kegiatanChartData}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 6, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v: number) =>
                    v >= 1_000_000_000
                      ? `${(v / 1_000_000_000).toFixed(1)}M`
                      : `${Math.round(v / 1_000_000)}Jt`
                  }
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="kode"
                  width={95}
                  tick={{ fill: '#0F172A', fontSize: 11, fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    formatRupiah(Number(value) || 0),
                    name === 'anggaran' ? 'Pagu Anggaran' : 'Realisasi SPJ',
                  ]}
                  labelFormatter={(kode) => {
                    const hit = kegiatanChartData.find((k) => k.kode === kode);
                    return hit ? `${hit.kode} — ${hit.fullNama}` : String(kode);
                  }}
                  contentStyle={{
                    borderRadius: '10px',
                    borderColor: '#CBD5E1',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="anggaran" fill="#1677F0" radius={[0, 4, 4, 0]} barSize={11} />
                <Bar dataKey="realisasi" fill="#14AE68" radius={[0, 4, 4, 0]} barSize={11} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Row 5: Ringkasan Status Realisasi + Riwayat Pembaruan Data */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-stretch">
        <section className="xl:col-span-6 flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#1565D8]">
                <PieChartIcon className="h-4 w-4" />
              </div>
              <h2 className="text-base font-bold text-[#0A2558]">Ringkasan Status Realisasi</h2>
            </div>

            <span className="text-xs text-slate-500 tabular-nums">
              Diperbarui:{' '}
              {activeSnapshot
                ? new Date(activeSnapshot.uploadedAt).toLocaleDateString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })
                : '-'}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/75 p-3.5">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                <span className="text-xl font-extrabold text-slate-900 tabular-nums">
                  {summary.statusCounts.baik}
                </span>
              </div>
              <div className="mt-1.5 text-xs font-semibold text-emerald-800">Baik</div>
              <div className="text-[11px] text-emerald-700">
                (&ge; {config.thresholds.rendahMaxPercent}%)
              </div>
            </div>

            <div className="rounded-xl border border-amber-100 bg-amber-50/80 p-3.5">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />
                <span className="text-xl font-extrabold text-slate-900 tabular-nums">
                  {summary.statusCounts.rendah}
                </span>
              </div>
              <div className="mt-1.5 text-xs font-semibold text-amber-800">Rendah</div>
              <div className="text-[11px] text-amber-700">
                (&gt; 0% – &lt; {config.thresholds.rendahMaxPercent}%)
              </div>
            </div>

            <div className="rounded-xl border border-red-100 bg-red-50/80 p-3.5">
              <div className="flex items-center gap-2">
                <XCircle className="h-5 w-5 text-red-500 shrink-0" />
                <span className="text-xl font-extrabold text-slate-900 tabular-nums">
                  {summary.statusCounts.belumTerealisasi}
                </span>
              </div>
              <div className="mt-1.5 text-xs font-semibold text-red-800">Belum Terealisasi</div>
              <div className="text-[11px] text-red-700">(0%)</div>
            </div>

            <div className="rounded-xl border border-blue-100 bg-blue-50/75 p-3.5">
              <div className="flex items-center gap-2">
                <Info className="h-5 w-5 text-[#1565D8] shrink-0" />
                <span className="text-xl font-extrabold text-slate-900 tabular-nums">
                  {summary.statusCounts.total}
                </span>
              </div>
              <div className="mt-1.5 text-xs font-semibold text-[#0A2558]">Total Subkegiatan</div>
              <div className="text-[11px] text-blue-700">{summary.totalRekening} pos rekening</div>
            </div>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-3">
            <div className="mb-2 text-xs font-semibold text-slate-600">
              Komposisi Sumber Dana Aktif
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-700">
              {summary.sumberDana.map((sd) => (
                <div key={sd.sumberDana} className="tabular-nums">
                  <span className="font-semibold text-slate-900">{sd.sumberDana}:</span>{' '}
                  <span>{formatCompactRupiah(sd.totalRealisasi)}</span>{' '}
                  <span className="text-slate-500">({formatPercent(sd.persentaseRealisasi)})</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="xl:col-span-6 flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#1565D8]">
                <Clock className="h-4 w-4" />
              </div>
              <h2 className="text-base font-bold text-[#0A2558]">Riwayat Pembaruan Data</h2>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('riwayat-pembaruan')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1565D8] hover:underline whitespace-nowrap"
            >
              <span>Lihat Detail</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 w-8">No</th>
                  <th className="px-3 py-2.5">Tanggal</th>
                  <th className="px-3 py-2.5">File Excel / Kertas Kerja</th>
                  <th className="px-3 py-2.5">Tahun</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Pengguna</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {recentHistory.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 text-slate-500 tabular-nums">{idx + 1}</td>
                    <td className="px-3 py-2.5 text-slate-700 tabular-nums whitespace-nowrap">
                      {new Date(item.uploadedAt).toLocaleDateString('id-ID', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-900 max-w-[200px] truncate">
                      {item.fileName}
                    </td>
                    <td className="px-3 py-2.5 text-slate-700 tabular-nums">{item.tahun}</td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                        {item.status === 'BERHASIL' ? 'Berhasil' : item.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700 max-w-[120px] truncate">
                      {item.uploadedBy}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <KegiatanDetailModal
        kegiatan={selectedKegiatan}
        targetPercent={targetSerapanPercent}
        rendahMaxPercent={config.thresholds.rendahMaxPercent}
        onSelectSubkegiatan={(sub) => {
          setSelectedKegiatan(null);
          setSelectedSubkeg(sub);
        }}
        onClose={() => setSelectedKegiatan(null)}
      />

      <SubkegiatanDetailModal
        subkegiatan={selectedSubkeg}
        rendahMaxPercent={config.thresholds.rendahMaxPercent}
        onClose={() => setSelectedSubkeg(null)}
      />
    </div>
  );
};
