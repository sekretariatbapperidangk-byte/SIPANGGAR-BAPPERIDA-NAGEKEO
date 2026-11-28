/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { AccountModal } from './components/AccountModal';
import { Sidebar } from './components/Sidebar';
import { TopHeader } from './components/TopHeader';
import { SIDEBAR_MENU_ITEMS } from './config/appConfig';
import { aggregateDashboardData } from './services/calculationService';
import {
  addAndActivateSnapshot,
  deleteSnapshot,
  loadAccounts,
  loadActiveUserId,
  loadAppConfig,
  loadSnapshots,
  resetSnapshotsToReference,
  saveAccounts,
  saveActiveUserId,
  saveAppConfig,
  setActiveSnapshot,
  syncSnapshotToExternalBackend,
} from './services/dataService';
import {
  addImportHistoryEntry,
  loadImportHistory,
  resetImportHistoryToSeed,
} from './services/importHistoryService';
import { DashboardPage } from './pages/DashboardPage';
import { DataAnggaranPage } from './pages/DataAnggaranPage';
import { ImportExcelPage } from './pages/ImportExcelPage';
import { LaporanPage } from './pages/LaporanPage';
import { MasterDataPage } from './pages/MasterDataPage';
import { MonitoringSubkegiatanPage } from './pages/MonitoringSubkegiatanPage';
import { MonitoringTriwulanPage } from './pages/MonitoringTriwulanPage';
import { PengaturanPage } from './pages/PengaturanPage';
import { RealisasiKeuanganPage } from './pages/RealisasiKeuanganPage';
import { RiwayatPembaruanPage } from './pages/RiwayatPembaruanPage';
import {
  AppConfig,
  ImportHistoryEntry,
  NavPageId,
  PeriodMode,
  Snapshot,
  UserAccount,
} from './types/budget';

export default function App() {
  const [snapshots, setSnapshots] = useState<Snapshot[]>(() => loadSnapshots());
  const [history, setHistory] = useState<ImportHistoryEntry[]>(() => loadImportHistory());
  const [config, setConfig] = useState<AppConfig>(() => loadAppConfig());
  const [accounts, setAccounts] = useState<UserAccount[]>(() => loadAccounts());
  const [activeUserId, setActiveUserId] = useState<string>(() => loadActiveUserId());

  const [activePage, setActivePage] = useState<NavPageId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);

  const availableYears = useMemo(() => {
    const yrs = Array.from(new Set(snapshots.map((s) => s.tahun))).sort((a, b) => b - a);
    return yrs.length > 0 ? yrs : [config.defaultTahun];
  }, [snapshots, config.defaultTahun]);

  const [selectedYear, setSelectedYear] = useState<number>(() => {
    const yrs = Array.from(new Set(loadSnapshots().map((s) => s.tahun))).sort((a, b) => b - a);
    return yrs[0] ?? loadAppConfig().defaultTahun;
  });
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodMode>('TAHUNAN');
  const [selectedProgramKode, setSelectedProgramKode] = useState<string>('ALL');
  const [selectedSumberDana, setSelectedSumberDana] = useState<string>('ALL');

  const currentUser = useMemo<UserAccount>(() => {
    return (
      accounts.find((a) => a.id === activeUserId && a.aktif) ??
      accounts.find((a) => a.aktif) ??
      accounts[0]
    );
  }, [accounts, activeUserId]);

  // Enforce role-based access guard if user switches from ADMIN to PIMPINAN
  useEffect(() => {
    const allowed = SIDEBAR_MENU_ITEMS.find((item) => item.id === activePage)?.allowedRoles;
    if (allowed && !allowed.includes(currentUser.role)) {
      setActivePage('dashboard');
    }
  }, [currentUser.role, activePage]);

  const snapshotsForYear = useMemo(
    () => snapshots.filter((s) => s.tahun === selectedYear),
    [snapshots, selectedYear]
  );

  const activeSnapshot = useMemo(() => {
    if (selectedPeriod !== 'TAHUNAN') {
      const quarterMatch = snapshotsForYear.find(
        (s) => s.triwulan === selectedPeriod && s.isActive
      ) ?? snapshotsForYear.find((s) => s.triwulan === selectedPeriod);
      if (quarterMatch) return quarterMatch;
    }
    return snapshotsForYear.find((s) => s.isActive) ?? snapshotsForYear[0] ?? null;
  }, [snapshotsForYear, selectedPeriod]);

  const sumberDanaOptions = useMemo(() => {
    const set = new Set<string>();
    (activeSnapshot?.records ?? []).forEach((r) => {
      if (r.sumberDana) set.add(r.sumberDana);
    });
    return Array.from(set).sort();
  }, [activeSnapshot]);

  const summary = useMemo(
    () =>
      aggregateDashboardData(activeSnapshot, snapshotsForYear, config.thresholds, {
        programKode: selectedProgramKode,
        sumberDana: selectedSumberDana,
        periodMode: selectedPeriod,
      }),
    [
      activeSnapshot,
      snapshotsForYear,
      config.thresholds,
      selectedProgramKode,
      selectedSumberDana,
      selectedPeriod,
    ]
  );

  const pageTitle = useMemo(() => {
    return SIDEBAR_MENU_ITEMS.find((m) => m.id === activePage)?.label ?? 'Dashboard';
  }, [activePage]);

  const handleSelectUser = (userId: string) => {
    setActiveUserId(userId);
    saveActiveUserId(userId);
  };

  const handleCommitSnapshot = async (
    newSnapshot: Snapshot,
    historyEntry: ImportHistoryEntry
  ): Promise<{ syncMessage?: string }> => {
    const nextSnapshots = addAndActivateSnapshot(newSnapshot);
    const nextHistory = addImportHistoryEntry(historyEntry);
    setSnapshots(nextSnapshots);
    setHistory(nextHistory);
    setSelectedYear(newSnapshot.tahun);
    setSelectedPeriod('TAHUNAN');

    if (config.integration.autoSyncOnImport && config.integration.provider !== 'browser-temp') {
      const syncRes = await syncSnapshotToExternalBackend(newSnapshot, config);
      return { syncMessage: syncRes.message };
    }

    return {
      syncMessage:
        'Data aktif disimpan sementara di penyimpanan lokal browser (localStorage).',
    };
  };

  const handleActivateSnapshot = (snapshotId: string) => {
    const next = setActiveSnapshot(snapshotId);
    setSnapshots(next);
    const target = next.find((s) => s.id === snapshotId);
    if (target) setSelectedYear(target.tahun);
  };

  const handleDeleteSnapshot = (snapshotId: string) => {
    const next = deleteSnapshot(snapshotId);
    setSnapshots(next);
  };

  const handleResetReference = () => {
    const nextSnaps = resetSnapshotsToReference();
    const nextHist = resetImportHistoryToSeed();
    setSnapshots(nextSnaps);
    setHistory(nextHist);
    setSelectedYear(nextSnaps[0].tahun);
    setSelectedPeriod('TAHUNAN');
    setSelectedProgramKode('ALL');
    setSelectedSumberDana('ALL');
  };

  const handleSaveConfig = (next: AppConfig) => {
    const saved = saveAppConfig(next);
    setConfig(saved);
  };

  const handleSaveAccounts = (next: UserAccount[]) => {
    saveAccounts(next);
    setAccounts(next);
  };

  return (
    <div className="min-h-screen bg-[#EEF3F9] text-slate-900">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        currentUser={currentUser}
        instansiName={config.instansi}
        appName={config.namaAplikasi}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="lg:pl-64 flex min-h-screen flex-col">
        <TopHeader
          activePage={activePage}
          pageTitle={pageTitle}
          instansiName={config.instansi}
          appName={config.namaAplikasi}
          availableYears={availableYears}
          selectedYear={selectedYear}
          onChangeYear={setSelectedYear}
          selectedPeriod={selectedPeriod}
          onChangePeriod={setSelectedPeriod}
          currentUser={currentUser}
          onOpenAccountModal={() => setAccountModalOpen(true)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 px-4 py-5 sm:px-6">
          <div className="mx-auto max-w-[1440px]">
            {activePage === 'dashboard' && (
              <DashboardPage
                summary={summary}
                activeSnapshot={activeSnapshot}
                history={history}
                config={config}
                userRole={currentUser.role}
                selectedProgramKode={selectedProgramKode}
                onChangeProgramKode={setSelectedProgramKode}
                selectedSumberDana={selectedSumberDana}
                onChangeSumberDana={setSelectedSumberDana}
                sumberDanaOptions={sumberDanaOptions}
                onNavigate={setActivePage}
              />
            )}

            {activePage === 'data-anggaran' && (
              <DataAnggaranPage
                activeSnapshot={activeSnapshot}
                selectedProgramKode={selectedProgramKode}
                onChangeProgramKode={setSelectedProgramKode}
                selectedSumberDana={selectedSumberDana}
                onChangeSumberDana={setSelectedSumberDana}
                sumberDanaOptions={sumberDanaOptions}
              />
            )}

            {activePage === 'realisasi-keuangan' && (
              <RealisasiKeuanganPage
                activeSnapshot={activeSnapshot}
                summary={summary}
                selectedProgramKode={selectedProgramKode}
                selectedSumberDana={selectedSumberDana}
              />
            )}

            {activePage === 'monitoring-triwulan' && (
              <MonitoringTriwulanPage
                summary={summary}
                snapshotsForYear={snapshotsForYear}
                selectedYear={selectedYear}
              />
            )}

            {activePage === 'monitoring-subkegiatan' && (
              <MonitoringSubkegiatanPage
                summary={summary}
                rendahMaxPercent={config.thresholds.rendahMaxPercent}
                selectedProgramKode={selectedProgramKode}
                onChangeProgramKode={setSelectedProgramKode}
              />
            )}

            {activePage === 'master-data' && (
              <MasterDataPage summary={summary} activeSnapshot={activeSnapshot} />
            )}

            {activePage === 'import-excel' && currentUser.role === 'ADMIN' && (
              <ImportExcelPage
                activeSnapshot={activeSnapshot}
                currentUserName={currentUser.namaLengkap}
                defaultTahun={selectedYear}
                onCommitSnapshot={handleCommitSnapshot}
                onGoToDashboard={() => setActivePage('dashboard')}
              />
            )}

            {activePage === 'laporan' && (
              <LaporanPage
                summary={summary}
                activeSnapshot={activeSnapshot}
                history={history}
                config={config}
                selectedProgramKode={selectedProgramKode}
                selectedSumberDana={selectedSumberDana}
              />
            )}

            {activePage === 'riwayat-pembaruan' && (
              <RiwayatPembaruanPage
                snapshots={snapshots}
                history={history}
                userRole={currentUser.role}
                onActivateSnapshot={handleActivateSnapshot}
                onDeleteSnapshot={handleDeleteSnapshot}
                onResetReference={handleResetReference}
              />
            )}

            {activePage === 'pengaturan' && currentUser.role === 'ADMIN' && (
              <PengaturanPage
                config={config}
                onSaveConfig={handleSaveConfig}
                accounts={accounts}
                onSaveAccounts={handleSaveAccounts}
                activeSnapshot={activeSnapshot}
              />
            )}
          </div>
        </main>

        <footer className="border-t border-slate-200 bg-white px-6 py-3.5 text-xs text-slate-500 print:hidden">
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2">
            <span>
              SIPANGGAR — {config.kepanjanganAplikasi} · {config.instansi}
            </span>
            <span>
              {config.integration.provider === 'browser-temp'
                ? 'Mode Pratinjau Lokal (Penyimpanan Sementara Browser)'
                : `Sinkronisasi Eksternal: ${config.integration.provider}`}
            </span>
          </div>
        </footer>
      </div>

      <AccountModal
        open={accountModalOpen}
        accounts={accounts}
        currentUser={currentUser}
        onSelectUser={handleSelectUser}
        onClose={() => setAccountModalOpen(false)}
      />
    </div>
  );
}
