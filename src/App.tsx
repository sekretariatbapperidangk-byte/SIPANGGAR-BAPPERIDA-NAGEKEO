/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccountModal } from './components/AccountModal';
import { Sidebar } from './components/Sidebar';
import { TopHeader } from './components/TopHeader';
import { DEFAULT_APP_CONFIG, SIDEBAR_MENU_ITEMS } from './config/appConfig';
import {
  AccessDeniedError,
  logoutSession,
  resolveAuthorizedSession,
  subscribeAuthState,
} from './services/authService';
import { aggregateDashboardData } from './services/calculationService';
import {
  activateSnapshotApi,
  commitSnapshotApi,
  createUserInviteApi,
  deleteSnapshotApi,
  loadWorkspaceBootstrap,
  resetSnapshotsApi,
  saveConfigApi,
  syncSnapshotToExternalBackend,
  updateUserInviteApi,
} from './services/dataService';
import { DashboardPage } from './pages/DashboardPage';
import { DataAnggaranPage } from './pages/DataAnggaranPage';
import { ImportExcelPage } from './pages/ImportExcelPage';
import { LaporanPage } from './pages/LaporanPage';
import { LoginPage } from './pages/LoginPage';
import { MasterDataPage } from './pages/MasterDataPage';
import { MonitoringSubkegiatanPage } from './pages/MonitoringSubkegiatanPage';
import { MonitoringTriwulanPage } from './pages/MonitoringTriwulanPage';
import { PengaturanPage } from './pages/PengaturanPage';
import { RealisasiKeuanganPage } from './pages/RealisasiKeuanganPage';
import { RiwayatPembaruanPage } from './pages/RiwayatPembaruanPage';
import {
  AppConfig,
  FasePagu,
  ImportHistoryEntry,
  NavPageId,
  PeriodMode,
  SecurityAuditEvent,
  Snapshot,
  UserAccount,
  UserRole,
} from './types/budget';

const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 menit tanpa aktivitas

export default function App() {
  const [authChecking, setAuthChecking] = useState(true);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [bootstrapLoading, setBootstrapLoading] = useState(false);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [history, setHistory] = useState<ImportHistoryEntry[]>([]);
  const [config, setConfig] = useState<AppConfig>(DEFAULT_APP_CONFIG);
  const [accounts, setAccounts] = useState<UserAccount[]>([]);
  const [securityLogs, setSecurityLogs] = useState<SecurityAuditEvent[]>([]);

  const [activePage, setActivePage] = useState<NavPageId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [peringatanOpen, setPeringatanOpen] = useState(true);

  const [selectedYear, setSelectedYear] = useState<number>(DEFAULT_APP_CONFIG.defaultTahun);
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodMode>('TAHUNAN');
  const [selectedFasePagu, setSelectedFasePagu] = useState<FasePagu>('PERUBAHAN');
  const [selectedProgramKode, setSelectedProgramKode] = useState<string>('ALL');
  const [selectedSumberDana, setSelectedSumberDana] = useState<string>('ALL');

  const popupSignInActiveRef = useRef(false);

  const clearSensitiveSessionState = useCallback((notice?: string) => {
    setCurrentUser(null);
    setSnapshots([]);
    setHistory([]);
    setAccounts([]);
    setSecurityLogs([]);
    setConfig(DEFAULT_APP_CONFIG);
    setAccountModalOpen(false);
    setMobileMenuOpen(false);
    setActivePage('dashboard');
    if (notice) {
      setSessionNotice(notice);
    }
  }, []);

  const loadAuthenticatedWorkspace = useCallback(async (user: UserAccount) => {
    setBootstrapLoading(true);
    try {
      const data = await loadWorkspaceBootstrap(user);
      setCurrentUser(data.user);
      setSnapshots(data.snapshots);
      setHistory(data.history);
      setConfig(data.config);
      setAccounts(data.accounts);
      setSecurityLogs(data.securityLogs);

      const yrs = Array.from(new Set(data.snapshots.map((s) => s.tahun))).sort((a, b) => b - a);
      setSelectedYear(yrs[0] ?? data.config.defaultTahun);
    } finally {
      setBootstrapLoading(false);
    }
  }, []);

  // Listen to Firebase Auth state changes across reloads and sign-outs
  useEffect(() => {
    const unsubscribe = subscribeAuthState((firebaseUser) => {
      if (popupSignInActiveRef.current) {
        return;
      }

      if (!firebaseUser) {
        clearSensitiveSessionState();
        setAuthChecking(false);
        return;
      }

      void (async () => {
        try {
          const user = await resolveAuthorizedSession(firebaseUser);
          setAuthError(null);
          setSessionNotice(null);
          await loadAuthenticatedWorkspace(user);
        } catch (err) {
          clearSensitiveSessionState();
          if (err instanceof AccessDeniedError) {
            setAuthError(err.message);
          } else {
            setAuthError(
              err instanceof Error
                ? err.message
                : 'Gagal memverifikasi otorisasi akun Anda.'
            );
          }
        } finally {
          setAuthChecking(false);
        }
      })();
    });

    return () => unsubscribe();
  }, [clearSensitiveSessionState, loadAuthenticatedWorkspace]);

  const handleAuthenticated = async (user: UserAccount) => {
    setSessionNotice(null);
    setAuthError(null);
    setCurrentUser(user);
    await loadAuthenticatedWorkspace(user);
  };

  const handleLogout = useCallback(
    async (notice?: string) => {
      await logoutSession();
      clearSensitiveSessionState(notice);
      setAuthError(null);
    },
    [clearSensitiveSessionState]
  );

  // Idle auto-logout (30 minutes of inactivity)
  useEffect(() => {
    if (!currentUser) return;
    let timerId = window.setTimeout(() => {
      void handleLogout('Sesi ditutup otomatis karena tidak ada aktivitas selama 30 menit.');
    }, IDLE_TIMEOUT_MS);

    const resetIdleTimer = () => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        void handleLogout('Sesi ditutup otomatis karena tidak ada aktivitas selama 30 menit.');
      }, IDLE_TIMEOUT_MS);
    };

    const events: Array<keyof WindowEventMap> = ['mousemove', 'keydown', 'click', 'scroll'];
    events.forEach((evt) => window.addEventListener(evt, resetIdleTimer, { passive: true }));

    return () => {
      window.clearTimeout(timerId);
      events.forEach((evt) => window.removeEventListener(evt, resetIdleTimer));
    };
  }, [currentUser, handleLogout]);

  // Enforce role-based access guard & hidden menu guard
  useEffect(() => {
    if (!currentUser) return;
    const menuItem = SIDEBAR_MENU_ITEMS.find((item) => item.id === activePage);
    if (!menuItem || menuItem.hidden || !menuItem.allowedRoles.includes(currentUser.role)) {
      setActivePage('dashboard');
    }
  }, [currentUser, activePage]);

  const availableYears = useMemo(() => {
    const yrs = Array.from(new Set(snapshots.map((s) => s.tahun))).sort((a, b) => b - a);
    return yrs.length > 0 ? yrs : [config.defaultTahun];
  }, [snapshots, config.defaultTahun]);

  const snapshotsForYear = useMemo(
    () => snapshots.filter((s) => s.tahun === selectedYear),
    [snapshots, selectedYear]
  );

  const activeSnapshot = useMemo(() => {
    if (selectedPeriod !== 'TAHUNAN') {
      const quarterMatch =
        snapshotsForYear.find((s) => s.triwulan === selectedPeriod && s.isActive) ??
        snapshotsForYear.find((s) => s.triwulan === selectedPeriod);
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
        fasePagu: selectedFasePagu,
      }),
    [
      activeSnapshot,
      snapshotsForYear,
      config.thresholds,
      selectedProgramKode,
      selectedSumberDana,
      selectedPeriod,
      selectedFasePagu,
    ]
  );

  const targetSerapanPercent = config.thresholds.targetSerapanPercent ?? 75;
  const belowTargetCount = useMemo(
    () =>
      summary.kegiatan.filter(
        (k) => k.paguAnggaran > 0 && k.persentaseRealisasi < targetSerapanPercent
      ).length,
    [summary.kegiatan, targetSerapanPercent]
  );

  const pageTitle = useMemo(() => {
    return SIDEBAR_MENU_ITEMS.find((m) => m.id === activePage)?.label ?? 'Dashboard';
  }, [activePage]);

  const handleClickPeringatan = () => {
    setActivePage('dashboard');
    setPeringatanOpen(true);
    setTimeout(() => {
      document.getElementById('peringatan-sistem')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const refreshAdminAuditQuietly = async (user: UserAccount) => {
    if (user.role !== 'ADMIN') return;
    try {
      const boot = await loadWorkspaceBootstrap(user);
      setSecurityLogs(boot.securityLogs);
    } catch {
      // Ignore quiet refresh error
    }
  };

  const handleCommitSnapshot = async (
    newSnapshot: Snapshot,
    historyEntry: ImportHistoryEntry
  ): Promise<{ syncMessage?: string }> => {
    if (!currentUser) throw new Error('Sesi tidak aktif.');
    const res = await commitSnapshotApi(
      newSnapshot,
      historyEntry,
      snapshots,
      history,
      currentUser
    );
    setSnapshots(res.snapshots);
    setHistory(res.history);
    setSelectedYear(newSnapshot.tahun);
    setSelectedPeriod('TAHUNAN');
    void refreshAdminAuditQuietly(currentUser);

    if (config.integration.autoSyncOnImport && config.integration.provider !== 'browser-temp') {
      const syncRes = await syncSnapshotToExternalBackend(newSnapshot, config);
      return { syncMessage: syncRes.message };
    }

    return {
      syncMessage: 'Snapshot terbaru berhasil disimpan pada Cloud Firestore terproteksi.',
    };
  };

  const handleActivateSnapshot = async (snapshotId: string) => {
    if (!currentUser) return;
    const res = await activateSnapshotApi(snapshotId, snapshots, currentUser);
    setSnapshots(res.snapshots);
    const target = res.snapshots.find((s) => s.id === snapshotId);
    if (target) setSelectedYear(target.tahun);
    void refreshAdminAuditQuietly(currentUser);
  };

  const handleDeleteSnapshot = async (snapshotId: string) => {
    if (!currentUser) return;
    const res = await deleteSnapshotApi(snapshotId, snapshots, history, currentUser);
    setSnapshots(res.snapshots);
    void refreshAdminAuditQuietly(currentUser);
  };

  const handleResetReference = async () => {
    if (!currentUser) return;
    const res = await resetSnapshotsApi(snapshots, currentUser);
    setSnapshots(res.snapshots);
    setHistory(res.history);
    if (res.snapshots[0]) {
      setSelectedYear(res.snapshots[0].tahun);
    }
    setSelectedPeriod('TAHUNAN');
    setSelectedFasePagu('PERUBAHAN');
    setSelectedProgramKode('ALL');
    setSelectedSumberDana('ALL');
    void refreshAdminAuditQuietly(currentUser);
  };

  const handleSaveConfig = async (next: AppConfig) => {
    if (!currentUser) return;
    const res = await saveConfigApi(next, currentUser);
    setConfig(res.config);
    void refreshAdminAuditQuietly(currentUser);
  };

  const handleCreateUser = async (payload: {
    email: string;
    namaLengkap: string;
    jabatan: string;
    nip?: string;
    role: UserRole;
  }) => {
    if (!currentUser) return;
    const res = await createUserInviteApi(payload, accounts, currentUser);
    setAccounts(res.accounts);
    void refreshAdminAuditQuietly(currentUser);
  };

  const handleUpdateUser = async (
    userId: string,
    payload: { aktif?: boolean; role?: UserRole }
  ) => {
    if (!currentUser) return;
    const res = await updateUserInviteApi(userId, payload, accounts, currentUser);
    setAccounts(res.accounts);
    void refreshAdminAuditQuietly(currentUser);
  };

  // Loading gate while verifying Firebase Auth state
  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#EEF3F9] flex flex-col items-center justify-center p-6 text-slate-700">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-200 border-t-[#0F52B8]" />
        <p className="mt-4 text-xs font-semibold text-slate-600">
          Memeriksa status keamanan SIPANGGAR...
        </p>
      </div>
    );
  }

  // Unauthenticated gate -> strictly show LoginPage (zero dashboard data rendered)
  if (!currentUser) {
    return (
      <LoginPage
        instansiName={DEFAULT_APP_CONFIG.instansi}
        sessionNotice={sessionNotice}
        authError={authError}
        onAuthenticated={handleAuthenticated}
        onStartPopupSignIn={() => {
          popupSignInActiveRef.current = true;
        }}
        onEndPopupSignIn={() => {
          popupSignInActiveRef.current = false;
        }}
      />
    );
  }

  // Loading workspace after login
  if (bootstrapLoading && snapshots.length === 0) {
    return (
      <div className="min-h-screen bg-[#EEF3F9] flex flex-col items-center justify-center p-6 text-slate-700">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-200 border-t-[#0F52B8]" />
        <p className="mt-4 text-xs font-semibold text-slate-600">
          Memuat data anggaran dan realisasi terautentikasi...
        </p>
      </div>
    );
  }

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
          availableYears={availableYears}
          selectedYear={selectedYear}
          onChangeYear={setSelectedYear}
          selectedFasePagu={selectedFasePagu}
          onChangeFasePagu={setSelectedFasePagu}
          belowTargetCount={belowTargetCount}
          onClickPeringatan={handleClickPeringatan}
          currentUser={currentUser}
          onOpenAccountModal={() => setAccountModalOpen(true)}
          onLogout={() => void handleLogout('Anda telah keluar dari sesi SIPANGGAR.')}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 px-4 py-5 sm:px-6">
          <div className="mx-auto max-w-[1440px]">
            {currentUser.role === 'ADMIN' &&
              activePage !== 'pengaturan' &&
              !accounts.some((acc) => acc.aktif && acc.role === 'PIMPINAN') && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
                  <div>
                    <span className="font-bold">Info Akses Pimpinan:</span> Belum ada alamat email
                    Google Pimpinan yang didaftarkan. Tambahkan email Google Kepala BAPPERIDA agar
                    dapat masuk memantau realisasi secara <em>read-only</em>.
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActivePage('pengaturan');
                      setTimeout(() => {
                        document
                          .getElementById('manajemen-akun')
                          ?.scrollIntoView({ behavior: 'smooth' });
                      }, 80);
                    }}
                    className="rounded-lg bg-amber-800 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-900 whitespace-nowrap"
                  >
                    Tambah Email Pimpinan Sekarang &rarr;
                  </button>
                </div>
              )}

            {activePage === 'dashboard' && (
              <DashboardPage
                summary={summary}
                activeSnapshot={activeSnapshot}
                history={history}
                config={config}
                userRole={currentUser.role}
                selectedFasePagu={selectedFasePagu}
                selectedPeriod={selectedPeriod}
                onChangePeriod={setSelectedPeriod}
                selectedProgramKode={selectedProgramKode}
                onChangeProgramKode={setSelectedProgramKode}
                selectedSumberDana={selectedSumberDana}
                onChangeSumberDana={setSelectedSumberDana}
                sumberDanaOptions={sumberDanaOptions}
                peringatanOpen={peringatanOpen}
                onTogglePeringatan={(open) =>
                  setPeringatanOpen((prev) => (open !== undefined ? open : !prev))
                }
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
                onActivateSnapshot={(id) => void handleActivateSnapshot(id)}
                onDeleteSnapshot={(id) => void handleDeleteSnapshot(id)}
                onResetReference={() => void handleResetReference()}
              />
            )}

            {activePage === 'pengaturan' && currentUser.role === 'ADMIN' && (
              <PengaturanPage
                config={config}
                onSaveConfig={handleSaveConfig}
                accounts={accounts}
                currentUserId={currentUser.id}
                onCreateUser={handleCreateUser}
                onUpdateUser={handleUpdateUser}
                securityLogs={securityLogs}
                activeSnapshot={activeSnapshot}
              />
            )}
          </div>
        </main>

        <footer className="border-t border-slate-200 bg-white px-6 py-3.5 text-xs text-slate-500 print:hidden">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
            <span>
              SIPANGGAR — {config.kepanjanganAplikasi} · {config.instansi}
            </span>
            <span>
              {config.integration.provider === 'browser-temp'
                ? 'Sesi Terautentikasi · Cloud Firestore Terproteksi'
                : `Sinkronisasi Eksternal: ${config.integration.provider}`}
            </span>
          </div>
        </footer>
      </div>

      <AccountModal
        open={accountModalOpen}
        currentUser={currentUser}
        onLogout={() => void handleLogout('Anda telah keluar dari sesi SIPANGGAR.')}
        onClose={() => setAccountModalOpen(false)}
      />
    </div>
  );
}
