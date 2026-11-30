import {
  User as FirebaseUser,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { UserAccount, UserRole } from '../types/budget';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'sekretariatbapperidangk@gmail.com';
export const PRIMARY_ADMIN_INVITE_ID = 'inv_admin_primary';

export class AccessDeniedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AccessDeniedError';
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (isPlainObject(value)) {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        clean[k] = stripUndefined(v);
      }
    }
    return clean as T;
  }
  return value;
}

function makeLogId(): string {
  return `log_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

async function writeLoginLog(params: {
  uid: string;
  email: string;
  eventType: string;
  status: 'BERHASIL' | 'DITOLAK';
  detail: string;
}): Promise<void> {
  const id = makeLogId();
  const path = `loginLogs/${id}`;
  try {
    await setDoc(doc(db, 'loginLogs', id), {
      id,
      uid: params.uid,
      email: params.email,
      eventType: params.eventType.slice(0, 40),
      status: params.status,
      detail: params.detail.slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeAuthState(
  callback: (user: FirebaseUser | null) => void
): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGooglePopup(): Promise<UserAccount> {
  let firebaseUser: FirebaseUser;
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    firebaseUser = cred.user;
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: string }).code)
        : '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new AccessDeniedError('Proses masuk dengan akun Google dibatalkan.');
    }
    if (code === 'auth/popup-blocked') {
      throw new AccessDeniedError(
        'Jendela pop-up login diblokir peramban. Izinkan pop-up untuk situs ini lalu coba lagi.'
      );
    }
    if (code === 'auth/unauthorized-domain') {
      throw new AccessDeniedError(
        'Domain hosting ini belum terdaftar pada Authorized Domains di Firebase Console (Authentication → Settings → Authorized domains).'
      );
    }
    throw new AccessDeniedError(
      err instanceof Error ? err.message : 'Gagal masuk menggunakan akun Google.'
    );
  }

  return resolveAuthorizedSession(firebaseUser);
}

export async function logoutSession(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // Ignore signOut failure on network blip
  }
}

interface InviteDocData {
  id: string;
  email: string;
  namaLengkap: string;
  jabatan: string;
  nip?: string;
  role: UserRole;
  aktif: boolean;
  boundUid?: string;
}

interface MemberDocData {
  uid: string;
  email: string;
  inviteId: string;
  namaLengkap: string;
  jabatan: string;
  nip?: string;
  role: UserRole;
  aktif: boolean;
}

export async function resolveAuthorizedSession(
  firebaseUser: FirebaseUser
): Promise<UserAccount> {
  const rawEmail = firebaseUser.email;
  if (!rawEmail || !firebaseUser.emailVerified) {
    await logoutSession();
    throw new AccessDeniedError(
      'Akun Google Anda harus memiliki alamat email terverifikasi untuk mengakses SIPANGGAR.'
    );
  }

  const uid = firebaseUser.uid;
  const emailLower = rawEmail.trim().toLowerCase();
  const isBootstrap = emailLower === BOOTSTRAPPED_ADMIN_EMAIL;

  // Query invites matching the verified Google email (note: allow list rules require matching request.auth.token.email)
  let inviteDocs: InviteDocData[] = [];
  try {
    const q = query(collection(db, 'invites'), where('email', '==', rawEmail));
    const snap = await getDocs(q);
    inviteDocs = snap.docs.map((d) => d.data() as InviteDocData);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'invites');
  }

  let activeInvite = inviteDocs.find((inv) => inv.aktif === true);

  if (!isBootstrap) {
    if (inviteDocs.length === 0) {
      await logoutSession();
      throw new AccessDeniedError(
        `Akun Google (${rawEmail}) belum terdaftar pada daftar akses resmi BAPPERIDA Kabupaten Nagekeo. Hubungi Administrator Keuangan untuk menambahkan email Anda melalui Pengaturan → Manajemen Akun.`
      );
    }
    if (!activeInvite) {
      await logoutSession();
      throw new AccessDeniedError(
        `Akses SIPANGGAR untuk akun Google (${rawEmail}) saat ini sedang dinonaktifkan oleh Administrator Keuangan.`
      );
    }
  } else if (!activeInvite) {
    // Ensure bootstrapped admin invite record exists in Firestore
    const existingPrimaryRef = doc(db, 'invites', PRIMARY_ADMIN_INVITE_ID);
    try {
      const existingPrimarySnap = await getDoc(existingPrimaryRef);
      if (existingPrimarySnap.exists()) {
        const data = existingPrimarySnap.data() as InviteDocData;
        if (!data.aktif || data.role !== 'ADMIN' || data.boundUid !== uid) {
          await updateDoc(existingPrimaryRef, {
            aktif: true,
            role: 'ADMIN',
            boundUid: uid,
            updatedAt: serverTimestamp(),
          });
        }
        activeInvite = { ...data, aktif: true, role: 'ADMIN', boundUid: uid };
      } else {
        const bootstrapInvite: InviteDocData = {
          id: PRIMARY_ADMIN_INVITE_ID,
          email: rawEmail,
          namaLengkap: firebaseUser.displayName?.trim() || 'Ernesta Bay Wea, SE',
          jabatan: 'Admin Keuangan / Bendahara Pengeluaran',
          role: 'ADMIN',
          aktif: true,
          boundUid: uid,
        };
        await setDoc(existingPrimaryRef, {
          ...bootstrapInvite,
          createdByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        activeInvite = bootstrapInvite;
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `invites/${PRIMARY_ADMIN_INVITE_ID}`);
    }
  }

  const resolvedInvite = activeInvite!;
  const resolvedRole: UserRole = isBootstrap ? 'ADMIN' : resolvedInvite.role;
  const memberRef = doc(db, 'members', uid);
  const memberPath = `members/${uid}`;

  let existingMember: MemberDocData | null = null;
  try {
    const memberSnap = await getDoc(memberRef);
    if (memberSnap.exists()) {
      existingMember = memberSnap.data() as MemberDocData;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, memberPath);
  }

  if (!existingMember) {
    try {
      await setDoc(
        memberRef,
        stripUndefined({
          uid,
          email: rawEmail,
          inviteId: resolvedInvite.id,
          namaLengkap: resolvedInvite.namaLengkap,
          jabatan: resolvedInvite.jabatan,
          nip: resolvedInvite.nip,
          role: resolvedRole,
          aktif: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, memberPath);
    }
  } else {
    if (!isBootstrap && existingMember.aktif !== true) {
      await logoutSession();
      throw new AccessDeniedError(
        `Akses keanggotaan untuk (${rawEmail}) telah dinonaktifkan oleh Administrator Keuangan.`
      );
    }
    try {
      await updateDoc(memberRef, {
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, memberPath);
    }
  }

  // Bind UID onto invite record on first login (permitted by firestore.rules for invited user)
  if (resolvedInvite.boundUid !== uid) {
    const invPath = `invites/${resolvedInvite.id}`;
    try {
      await updateDoc(doc(db, 'invites', resolvedInvite.id), {
        boundUid: uid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, invPath);
    }
  }

  // Record audit login event in /loginLogs
  await writeLoginLog({
    uid,
    email: rawEmail,
    eventType: 'LOGIN_SUCCESS',
    status: 'BERHASIL',
    detail: `Masuk via Google Sign-In sebagai ${resolvedRole} (${resolvedInvite.namaLengkap}).`,
  });

  const nowIso = new Date().toISOString();
  return {
    id: resolvedInvite.id,
    uid,
    boundUid: uid,
    email: rawEmail,
    username: rawEmail.split('@')[0] || rawEmail,
    namaLengkap: resolvedInvite.namaLengkap,
    jabatan: resolvedInvite.jabatan,
    nip: resolvedInvite.nip,
    role: resolvedRole,
    aktif: true,
    lastLoginAt: nowIso,
  };
}
