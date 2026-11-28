import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';

type UserRole = 'ADMIN' | 'PIMPINAN';

interface StoredUser {
  id: string;
  username: string;
  namaLengkap: string;
  jabatan: string;
  nip?: string;
  role: UserRole;
  aktif: boolean;
  passwordHash: string | null;
  passwordSalt: string | null;
  createdAt: string;
  lastLoginAt?: string;
}

interface SecurityAuditEvent {
  id: string;
  timestamp: string;
  eventType:
    | 'ADMIN_CLAIM'
    | 'LOGIN_SUCCESS'
    | 'LOGIN_FAILED'
    | 'LOCKOUT_TRIGGERED'
    | 'LOGOUT'
    | 'PASSWORD_CHANGED'
    | 'USER_CREATED'
    | 'USER_UPDATED'
    | 'SNAPSHOT_IMPORTED'
    | 'SNAPSHOT_ACTIVATED'
    | 'SNAPSHOT_DELETED'
    | 'DATA_RESET'
    | 'CONFIG_UPDATED'
    | 'EXTERNAL_SYNC';
  username: string;
  ip: string;
  status: 'BERHASIL' | 'DITOLAK';
  detail: string;
}

interface StoreState {
  users: StoredUser[];
  snapshots: Record<string, unknown>[];
  history: Record<string, unknown>[];
  config: Record<string, unknown>;
  securityLogs: SecurityAuditEvent[];
}

interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
  tokenId?: string;
}

const PORT = Number(process.env.PORT) || 3000;
const STORE_PATH = path.resolve(process.cwd(), '.sipanggar-store.json');
const SEED_PATH = path.resolve(process.cwd(), 'server', 'lpjSeedData.json');

// Session signing secret from env, or strong ephemeral in-memory random secret
const SESSION_SECRET =
  process.env.SIPANGGAR_SESSION_SECRET && process.env.SIPANGGAR_SESSION_SECRET.length >= 16
    ? process.env.SIPANGGAR_SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 5 * 60 * 1000; // 5 minutes
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

const loginAttempts = new Map<
  string,
  { attempts: number; firstAttemptAt: number; lockedUntil: number }
>();
const revokedTokenIds = new Map<string, number>();

function getEnvAdminPasscode(): string {
  return (process.env.SIPANGGAR_ADMIN_PASSCODE || '').trim();
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPasswordHash(password: string, salt: string, expectedHashHex: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeTextEqual(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function validateStrongPassword(password: string): string | null {
  if (typeof password !== 'string' || password.length < 10) {
    return 'Kata sandi minimal harus 10 karakter.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Kata sandi harus mengandung minimal 1 huruf kapital (A-Z).';
  }
  if (!/[a-z]/.test(password)) {
    return 'Kata sandi harus mengandung minimal 1 huruf kecil (a-z).';
  }
  if (!/[0-9]/.test(password)) {
    return 'Kata sandi harus mengandung minimal 1 angka (0-9).';
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return 'Kata sandi harus mengandung minimal 1 karakter simbol (misal !@#$%).';
  }
  return null;
}

function signSessionToken(user: StoredUser): {
  token: string;
  jti: string;
  expiresAt: string;
} {
  const jti = crypto.randomUUID();
  const exp = Date.now() + SESSION_TTL_MS;
  const payload = {
    jti,
    sub: user.id,
    role: user.role,
    exp,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  return {
    token: `${encodedPayload}.${sig}`,
    jti,
    expiresAt: new Date(exp).toISOString(),
  };
}

function verifySessionToken(
  token: string
): { jti: string; sub: string; role: UserRole; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, sig] = parts;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  if (!timingSafeTextEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as { jti?: string; sub?: string; role?: UserRole; exp?: number };

    if (!parsed.jti || !parsed.sub || !parsed.role || !parsed.exp) return null;
    if (Date.now() > parsed.exp) return null;

    // Clean expired revocations lazily
    const revokedExp = revokedTokenIds.get(parsed.jti);
    if (revokedExp !== undefined) return null;

    return {
      jti: parsed.jti,
      sub: parsed.sub,
      role: parsed.role,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

function createInitialStore(): StoreState {
  const seedRaw = fs.readFileSync(SEED_PATH, 'utf8');
  const seedSnapshot = JSON.parse(seedRaw) as Record<string, unknown>;
  const records = Array.isArray(seedSnapshot.records) ? seedSnapshot.records : [];

  const seedHistoryEntry = {
    id: 'hist-lpj-2026-ref',
    snapshotId: seedSnapshot.id,
    tahun: seedSnapshot.tahun,
    periodeLabel: seedSnapshot.periodeLabel,
    fileName: seedSnapshot.fileName,
    sheetName: seedSnapshot.sheetName,
    uploadedAt: seedSnapshot.uploadedAt,
    uploadedBy: seedSnapshot.uploadedBy,
    status: 'BERHASIL',
    totalBarisDibaca: records.length,
    totalBarisValid: records.length,
    ringkasanDiff: {
      baru: records.length,
      berubah: 0,
      tidakBerubah: 0,
      tidakDitemukan: 0,
    },
    catatan:
      'Data acuan resmi Laporan Pertanggungjawaban Pengesahan Keuangan BAPPERIDA Kabupaten Nagekeo (4 Program Resmi).',
  };

  const defaultConfig = {
    instansi: 'BAPPERIDA Kabupaten Nagekeo',
    namaAplikasi: 'SIPANGGAR',
    kepanjanganAplikasi: 'Sistem Pemantauan Anggaran dan Realisasi',
    kabupaten: 'Kabupaten Nagekeo',
    defaultTahun: 2026,
    thresholds: {
      rendahMaxPercent: 50,
      targetSerapanPercent: 75,
    },
    integration: {
      provider: 'browser-temp',
      endpointUrl: '',
      spreadsheetId: '',
      sheetName: 'SIPANGGAR_SNAPSHOT',
      autoSyncOnImport: false,
    },
    penandatanganNama: 'HILDEGARDIS M. KASI, S.IP., MPA',
    penandatanganNip: '197607152003122012',
    penandatanganJabatan: 'Pengguna Anggaran BAPPERIDA Kab. Nagekeo',
  };

  const nowIso = new Date().toISOString();
  const users: StoredUser[] = [
    {
      id: 'usr-admin-01',
      username: 'admin.keuangan',
      namaLengkap: 'Ernesta Bay Wea, SE',
      jabatan: 'Admin Keuangan / Bendahara Pengeluaran',
      role: 'ADMIN',
      aktif: true,
      passwordHash: null,
      passwordSalt: null,
      createdAt: nowIso,
    },
    {
      id: 'usr-pimpinan-01',
      username: 'kepala.bapperida',
      namaLengkap: 'HILDEGARDIS M. KASI, S.IP., MPA',
      jabatan: 'Kepala BAPPERIDA / Pengguna Anggaran',
      nip: '197607152003122012',
      role: 'PIMPINAN',
      aktif: true,
      passwordHash: null,
      passwordSalt: null,
      createdAt: nowIso,
    },
  ];

  return {
    users,
    snapshots: [seedSnapshot],
    history: [seedHistoryEntry],
    config: defaultConfig,
    securityLogs: [],
  };
}

function loadStore(): StoreState {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      const initial = createInitialStore();
      fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), { mode: 0o600 });
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as StoreState;
    if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.snapshots)) {
      const initial = createInitialStore();
      fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), { mode: 0o600 });
      return initial;
    }
    return parsed;
  } catch {
    return createInitialStore();
  }
}

function saveStore(store: StoreState): void {
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), { mode: 0o600 });
}

function sanitizeUser(user: StoredUser) {
  return {
    id: user.id,
    username: user.username,
    namaLengkap: user.namaLengkap,
    jabatan: user.jabatan,
    nip: user.nip,
    role: user.role,
    aktif: user.aktif,
    hasPassword: Boolean(user.passwordHash),
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
  };
}

function appendSecurityLog(
  store: StoreState,
  entry: Omit<SecurityAuditEvent, 'id' | 'timestamp'>
): void {
  const event: SecurityAuditEvent = {
    id: `sec-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  store.securityLogs = [event, ...(store.securityLogs || [])].slice(0, 150);
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal'
  ) {
    return true;
  }
  const ipType = net.isIP(lower);
  if (ipType === 4) {
    const parts = lower.split('.').map(Number);
    if (parts[0] === 127 || parts[0] === 10 || parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
  }
  if (ipType === 6) {
    if (lower === '::1' || lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) {
      return true;
    }
  }
  return false;
}

function validateExternalSyncUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    if (isPrivateOrBlockedHost(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi tidak ditemukan. Silakan masuk terlebih dahulu.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const claims = verifySessionToken(token);
  if (!claims) {
    res.status(401).json({ error: 'Token sesi tidak valid atau telah berakhir.' });
    return;
  }

  const store = loadStore();
  const user = store.users.find((u) => u.id === claims.sub);
  if (!user || !user.aktif) {
    res.status(401).json({ error: 'Akun pengguna tidak aktif atau tidak ditemukan.' });
    return;
  }

  req.authUser = user;
  req.tokenId = claims.jti;
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.role !== 'ADMIN') {
    res.status(403).json({ error: 'Akses ditolak. Fitur ini hanya untuk Administrator Keuangan.' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '15mb' }));

  // Baseline Security Headers (iframe-friendly for AI Studio preview)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store');
    }
    next();
  });

  // 1. Public Auth Status (returns ONLY setup boolean, never credentials or user list)
  app.get('/api/auth/status', (_req, res) => {
    const store = loadStore();
    const envPasscode = getEnvAdminPasscode();
    const primaryAdmin = store.users.find((u) => u.id === 'usr-admin-01' && u.role === 'ADMIN');
    const needsInitialSetup = !envPasscode && !(primaryAdmin && primaryAdmin.passwordHash);

    res.json({
      needsInitialSetup,
      envPasscodeConfigured: Boolean(envPasscode),
      instansi: (store.config.instansi as string) || 'BAPPERIDA Kabupaten Nagekeo',
    });
  });

  // 2. First-Run Admin Claim Route (atomically hashes & locks once claimed)
  app.post('/api/auth/claim-admin', (req, res) => {
    const store = loadStore();
    const envPasscode = getEnvAdminPasscode();
    const primaryAdmin = store.users.find((u) => u.id === 'usr-admin-01' && u.role === 'ADMIN');

    if (envPasscode || (primaryAdmin && primaryAdmin.passwordHash)) {
      res.status(409).json({
        error: 'Aktivasi keamanan awal sudah selesai. Gunakan halaman login standar.',
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const policyError = validateStrongPassword(password);
    if (policyError) {
      res.status(400).json({ error: policyError });
      return;
    }

    if (!primaryAdmin) {
      res.status(500).json({ error: 'Akun administrator awal tidak ditemukan.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    primaryAdmin.passwordSalt = salt;
    primaryAdmin.passwordHash = hash;
    primaryAdmin.lastLoginAt = new Date().toISOString();

    appendSecurityLog(store, {
      eventType: 'ADMIN_CLAIM',
      username: primaryAdmin.username,
      ip: getClientIp(req),
      status: 'BERHASIL',
      detail: 'Kata sandi Administrator Keuangan awal diaktifkan dan dienkripsi.',
    });
    saveStore(store);

    const session = signSessionToken(primaryAdmin);
    res.json({
      token: session.token,
      expiresAt: session.expiresAt,
      user: sanitizeUser(primaryAdmin),
    });
  });

  // 3. Login with Rate Limiting, Brute-Force Lockout, & Server-Side Verification
  app.post('/api/auth/login', (req, res) => {
    const usernameRaw = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const ip = getClientIp(req);

    if (!usernameRaw || !password) {
      res.status(400).json({ error: 'Nama pengguna dan kata sandi wajib diisi.' });
      return;
    }

    const attemptKey = `${ip}::${usernameRaw.toLowerCase()}`;
    const now = Date.now();
    const existingAttempt = loginAttempts.get(attemptKey);

    if (existingAttempt && existingAttempt.lockedUntil > now) {
      const retryAfterSeconds = Math.ceil((existingAttempt.lockedUntil - now) / 1000);
      res.status(429).json({
        error: `Terlalu banyak percobaan gagal. Akun dikunci sementara selama ${retryAfterSeconds} detik.`,
        retryAfterSeconds,
      });
      return;
    }

    const store = loadStore();
    const user = store.users.find(
      (u) => u.username.toLowerCase() === usernameRaw.toLowerCase()
    );
    const envPasscode = getEnvAdminPasscode();

    let passwordValid = false;
    if (user && user.aktif) {
      if (user.id === 'usr-admin-01' && envPasscode) {
        // Configured env passcode always overrides claimed fallback hash
        passwordValid = timingSafeTextEqual(password, envPasscode);
      } else if (user.passwordHash && user.passwordSalt) {
        passwordValid = verifyPasswordHash(password, user.passwordSalt, user.passwordHash);
      }
    }

    if (!user || !passwordValid) {
      const prev =
        existingAttempt && now - existingAttempt.firstAttemptAt <= ATTEMPT_WINDOW_MS
          ? existingAttempt
          : { attempts: 0, firstAttemptAt: now, lockedUntil: 0 };

      const nextAttempts = prev.attempts + 1;
      const shouldLock = nextAttempts >= MAX_LOGIN_ATTEMPTS;
      loginAttempts.set(attemptKey, {
        attempts: nextAttempts,
        firstAttemptAt: prev.firstAttemptAt,
        lockedUntil: shouldLock ? now + LOCKOUT_DURATION_MS : 0,
      });

      appendSecurityLog(store, {
        eventType: shouldLock ? 'LOCKOUT_TRIGGERED' : 'LOGIN_FAILED',
        username: usernameRaw,
        ip,
        status: 'DITOLAK',
        detail: shouldLock
          ? 'Akun dikunci 5 menit setelah 5 percobaan login gagal.'
          : `Percobaan login gagal (${nextAttempts}/${MAX_LOGIN_ATTEMPTS}).`,
      });
      saveStore(store);

      if (shouldLock) {
        res.status(429).json({
          error:
            'Terlalu banyak percobaan gagal (5x). Akses login dikunci selama 5 menit untuk keamanan.',
          retryAfterSeconds: Math.ceil(LOCKOUT_DURATION_MS / 1000),
        });
        return;
      }

      const remaining = MAX_LOGIN_ATTEMPTS - nextAttempts;
      res.status(401).json({
        error: `Nama pengguna atau kata sandi salah. Sisa percobaan sebelum penguncian: ${remaining}x.`,
      });
      return;
    }

    if (!user.aktif) {
      res.status(403).json({ error: 'Akun ini dinonaktifkan oleh Administrator.' });
      return;
    }

    loginAttempts.delete(attemptKey);
    user.lastLoginAt = new Date().toISOString();
    appendSecurityLog(store, {
      eventType: 'LOGIN_SUCCESS',
      username: user.username,
      ip,
      status: 'BERHASIL',
      detail: `Login berhasil sebagai ${user.role}.`,
    });
    saveStore(store);

    const session = signSessionToken(user);
    res.json({
      token: session.token,
      expiresAt: session.expiresAt,
      user: sanitizeUser(user),
    });
  });

  // 4. Logout (Server-Side Token Revocation)
  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.tokenId) {
      revokedTokenIds.set(req.tokenId, Date.now() + SESSION_TTL_MS);
    }
    const store = loadStore();
    if (req.authUser) {
      appendSecurityLog(store, {
        eventType: 'LOGOUT',
        username: req.authUser.username,
        ip: getClientIp(req),
        status: 'BERHASIL',
        detail: 'Pengguna keluar dan token sesi dicabut di server.',
      });
      saveStore(store);
    }
    res.json({ ok: true });
  });

  // 5. Authenticated Bootstrap Payload
  app.get('/api/bootstrap', requireAuth, (req: AuthenticatedRequest, res) => {
    const store = loadStore();
    const isAdmin = req.authUser?.role === 'ADMIN';
    res.json({
      user: req.authUser ? sanitizeUser(req.authUser) : null,
      snapshots: store.snapshots,
      history: store.history,
      config: store.config,
      accounts: isAdmin ? store.users.map(sanitizeUser) : [],
      securityLogs: isAdmin ? store.securityLogs : [],
      envPasscodeConfigured: Boolean(getEnvAdminPasscode()),
    });
  });

  // 6. Change Own Password
  app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    const policyError = validateStrongPassword(newPassword);
    if (policyError) {
      res.status(400).json({ error: policyError });
      return;
    }

    const store = loadStore();
    const user = store.users.find((u) => u.id === req.authUser?.id);
    if (!user) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }

    const envPasscode = getEnvAdminPasscode();
    if (user.id === 'usr-admin-01' && envPasscode) {
      res.status(400).json({
        error:
          'Kata sandi Admin utama saat ini dikendalikan oleh variabel SIPANGGAR_ADMIN_PASSCODE pada Secrets server.',
      });
      return;
    }

    if (
      !user.passwordHash ||
      !user.passwordSalt ||
      !verifyPasswordHash(currentPassword, user.passwordSalt, user.passwordHash)
    ) {
      res.status(401).json({ error: 'Kata sandi saat ini tidak sesuai.' });
      return;
    }

    const { salt, hash } = hashPassword(newPassword);
    user.passwordSalt = salt;
    user.passwordHash = hash;
    appendSecurityLog(store, {
      eventType: 'PASSWORD_CHANGED',
      username: user.username,
      ip: getClientIp(req),
      status: 'BERHASIL',
      detail: 'Pengguna memperbarui kata sandi akun.',
    });
    saveStore(store);

    res.json({ ok: true, message: 'Kata sandi berhasil diperbarui.' });
  });

  // 7. ADMIN-ONLY: Create User Account
  app.post('/api/users', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const namaLengkap =
      typeof req.body?.namaLengkap === 'string' ? req.body.namaLengkap.trim() : '';
    const jabatan = typeof req.body?.jabatan === 'string' ? req.body.jabatan.trim() : '';
    const nip = typeof req.body?.nip === 'string' ? req.body.nip.trim() : '';
    const role: UserRole = req.body?.role === 'ADMIN' ? 'ADMIN' : 'PIMPINAN';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!username || !/^[a-zA-Z0-9._-]{4,32}$/.test(username)) {
      res.status(400).json({
        error: 'Username harus 4–32 karakter (huruf, angka, titik, garis bawah, atau tanda hubung).',
      });
      return;
    }
    if (!namaLengkap || !jabatan) {
      res.status(400).json({ error: 'Nama lengkap dan jabatan wajib diisi.' });
      return;
    }

    const policyError = validateStrongPassword(password);
    if (policyError) {
      res.status(400).json({ error: policyError });
      return;
    }

    const store = loadStore();
    if (store.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
      res.status(409).json({ error: 'Username sudah terdaftar.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const created: StoredUser = {
      id: `usr-${Date.now()}`,
      username,
      namaLengkap,
      jabatan,
      nip: nip || undefined,
      role,
      aktif: true,
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: new Date().toISOString(),
    };
    store.users.push(created);
    appendSecurityLog(store, {
      eventType: 'USER_CREATED',
      username: req.authUser!.username,
      ip: getClientIp(req),
      status: 'BERHASIL',
      detail: `Membuat akun ${created.username} (${created.role}).`,
    });
    saveStore(store);

    res.status(201).json({
      accounts: store.users.map(sanitizeUser),
    });
  });

  // 8. ADMIN-ONLY: Update User (Toggle Active or Set Password)
  app.put('/api/users/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const store = loadStore();
    const target = store.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }

    if (typeof req.body?.aktif === 'boolean') {
      if (target.id === req.authUser?.id && !req.body.aktif) {
        res.status(400).json({ error: 'Anda tidak dapat menonaktifkan akun yang sedang dipakai.' });
        return;
      }
      target.aktif = req.body.aktif;
    }

    if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length > 0) {
      const policyError = validateStrongPassword(req.body.newPassword);
      if (policyError) {
        res.status(400).json({ error: policyError });
        return;
      }
      const { salt, hash } = hashPassword(req.body.newPassword);
      target.passwordSalt = salt;
      target.passwordHash = hash;
    }

    appendSecurityLog(store, {
      eventType: 'USER_UPDATED',
      username: req.authUser!.username,
      ip: getClientIp(req),
      status: 'BERHASIL',
      detail: `Memperbarui status/kredensial akun ${target.username}.`,
    });
    saveStore(store);

    res.json({
      accounts: store.users.map(sanitizeUser),
    });
  });

  // 9. ADMIN-ONLY: Import / Activate / Delete / Reset Snapshots
  app.post('/api/snapshots', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const snapshot = req.body?.snapshot as Record<string, unknown> | undefined;
    const historyEntry = req.body?.historyEntry as Record<string, unknown> | undefined;

    if (!snapshot || !Array.isArray(snapshot.records) || !historyEntry) {
      res.status(400).json({ error: 'Payload snapshot dan riwayat impor tidak valid.' });
      return;
    }

    const store = loadStore();
    const targetTahun = Number(snapshot.tahun);
    const deactivated = store.snapshots.map((s) =>
      Number(s.tahun) === targetTahun ? { ...s, isActive: false } : s
    );
    store.snapshots = [{ ...snapshot, isActive: true }, ...deactivated];
    store.history = [historyEntry, ...store.history];

    appendSecurityLog(store, {
      eventType: 'SNAPSHOT_IMPORTED',
      username: req.authUser!.username,
      ip: getClientIp(req),
      status: 'BERHASIL',
      detail: `Mengimpor snapshot ${String(snapshot.periodeLabel || '')} (${String(
        snapshot.fileName || ''
      )}).`,
    });
    saveStore(store);

    res.json({ snapshots: store.snapshots, history: store.history });
  });

  app.post(
    '/api/snapshots/:id/activate',
    requireAuth,
    requireAdmin,
    (req: AuthenticatedRequest, res) => {
      const store = loadStore();
      const target = store.snapshots.find((s) => s.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Snapshot tidak ditemukan.' });
        return;
      }

      const targetTahun = Number(target.tahun);
      store.snapshots = store.snapshots.map((s) =>
        Number(s.tahun) === targetTahun ? { ...s, isActive: s.id === req.params.id } : s
      );

      appendSecurityLog(store, {
        eventType: 'SNAPSHOT_ACTIVATED',
        username: req.authUser!.username,
        ip: getClientIp(req),
        status: 'BERHASIL',
        detail: `Mengaktifkan snapshot ${String(target.periodeLabel || target.id)}.`,
      });
      saveStore(store);

      res.json({ snapshots: store.snapshots });
    }
  );

  app.delete('/api/snapshots/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const store = loadStore();
    const target = store.snapshots.find((s) => s.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Snapshot tidak ditemukan.' });
      return;
    }
    if (target.isReferenceSeed) {
      res.status(400).json({ error: 'Data acuan resmi LPJ tidak dapat dihapus.' });
      return;
    }

    let remaining = store.snapshots.filter((s) => s.id !== req.params.id);
    const targetTahun = Number(target.tahun);
    const hasActive = remaining.some((s) => Number(s.tahun) === targetTahun && s.isActive);
    if (!hasActive) {
      const idx = remaining.findIndex((s) => Number(s.tahun) === targetTahun);
      if (idx >= 0) {
        remaining = remaining.map((s, i) => (i === idx ? { ...s, isActive: true } : s));
      }
    }
    store.snapshots = remaining;
    appendSecurityLog(store, {
      eventType: 'SNAPSHOT_DELETED',
      username: req.authUser!.username,
      ip: getClientIp(req),
      status: 'BERHASIL',
      detail: `Menghapus snapshot ${String(target.periodeLabel || target.id)}.`,
    });
    saveStore(store);

    res.json({ snapshots: store.snapshots });
  });

  app.post('/api/snapshots/reset', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const store = loadStore();
    const fresh = createInitialStore();
    store.snapshots = fresh.snapshots;
    store.history = fresh.history;
    appendSecurityLog(store, {
      eventType: 'DATA_RESET',
      username: req.authUser!.username,
      ip: getClientIp(req),
      status: 'BERHASIL',
      detail: 'Memulihkan snapshot dan riwayat impor ke data acuan resmi LPJ 2026.',
    });
    saveStore(store);

    res.json({ snapshots: store.snapshots, history: store.history });
  });

  // 10. ADMIN-ONLY: Update App Configuration
  app.put('/api/config', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const nextConfig = req.body?.config as Record<string, unknown> | undefined;
    if (!nextConfig || typeof nextConfig !== 'object') {
      res.status(400).json({ error: 'Konfigurasi tidak valid.' });
      return;
    }

    const store = loadStore();
    store.config = nextConfig;
    appendSecurityLog(store, {
      eventType: 'CONFIG_UPDATED',
      username: req.authUser!.username,
      ip: getClientIp(req),
      status: 'BERHASIL',
      detail: 'Memperbarui konfigurasi instansi, ambang batas, dan integrasi.',
    });
    saveStore(store);

    res.json({ config: store.config });
  });

  // 11. ADMIN-ONLY: SSRF-Protected External Sync
  app.post('/api/sync', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const store = loadStore();
    const integration = (store.config.integration || {}) as {
      provider?: string;
      endpointUrl?: string;
      spreadsheetId?: string;
      sheetName?: string;
    };

    const provider = String(req.body?.provider || integration.provider || 'browser-temp');
    const endpointUrl = String(req.body?.endpointUrl || integration.endpointUrl || '').trim();
    const snapshot = req.body?.snapshot as Record<string, unknown> | undefined;

    if (provider === 'browser-temp') {
      res.status(400).json({
        ok: false,
        message:
          'Penyimpanan saat ini berada pada mode lokal server. Pilih Google Apps Script atau REST API untuk sinkronisasi eksternal.',
      });
      return;
    }

    const validatedUrl = validateExternalSyncUrl(endpointUrl);
    if (!validatedUrl) {
      res.status(400).json({
        ok: false,
        message:
          'URL endpoint ditolak. Gunakan URL HTTPS publik yang valid (alamat lokal/internal diblokir demi keamanan).',
      });
      return;
    }

    try {
      const response = await fetch(validatedUrl.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'SIPANGGAR_BAPPERIDA_NAGEKEO',
          provider,
          spreadsheetId: integration.spreadsheetId || '',
          sheetName: integration.sheetName || 'SIPANGGAR_SNAPSHOT',
          snapshot,
        }),
      });

      if (!response.ok) {
        res.status(502).json({
          ok: false,
          message: `Endpoint tujuan mengembalikan HTTP ${response.status}.`,
        });
        return;
      }

      const syncedAt = new Date().toISOString();
      appendSecurityLog(store, {
        eventType: 'EXTERNAL_SYNC',
        username: req.authUser!.username,
        ip: getClientIp(req),
        status: 'BERHASIL',
        detail: `Sinkronisasi ke ${validatedUrl.hostname} berhasil.`,
      });
      saveStore(store);

      res.json({
        ok: true,
        syncedAt,
        message: `Sinkronisasi ke ${validatedUrl.hostname} berhasil.`,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        message: `Gagal terhubung ke endpoint eksternal: ${
          err instanceof Error ? err.message : 'Network error'
        }`,
      });
    }
  });

  // Mount Vite Dev Middleware or Static Production Build
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SIPANGGAR server aktif pada http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal memulai server SIPANGGAR:', err);
  process.exit(1);
});
