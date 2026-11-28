import { AuthStatusResponse, BootstrapResponse, UserAccount } from '../types/budget';

/**
 * In-memory authentication token store.
 * Intentionally NOT persisted to localStorage or sessionStorage so XSS/shared-browser
 * persistence cannot leak active Bearer credentials.
 */
let inMemoryToken: string | null = null;
let unauthorizedHandler: ((reason?: string) => void) | null = null;

export class ApiError extends Error {
  status: number;
  retryAfterSeconds?: number;

  constructor(message: string, status: number, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export function clearAuthToken(): void {
  inMemoryToken = null;
}

export function setUnauthorizedHandler(handler: ((reason?: string) => void) | null): void {
  unauthorizedHandler = handler;
}

async function parseErrorResponse(res: Response): Promise<ApiError> {
  try {
    const body = (await res.json()) as {
      error?: string;
      message?: string;
      retryAfterSeconds?: number;
    };
    const msg =
      body.error ||
      body.message ||
      `Permintaan gagal dengan kode HTTP ${res.status}.`;
    return new ApiError(msg, res.status, body.retryAfterSeconds);
  } catch {
    return new ApiError(`Permintaan gagal dengan kode HTTP ${res.status}.`, res.status);
  }
}

export async function authenticatedFetch<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const token = inMemoryToken;
  if (!token) {
    throw new ApiError('Sesi belum aktif. Silakan masuk terlebih dahulu.', 401);
  }

  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  if (res.status === 401) {
    const err = await parseErrorResponse(res);
    inMemoryToken = null;
    if (unauthorizedHandler) {
      unauthorizedHandler(err.message);
    }
    throw err;
  }

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  return (await res.json()) as T;
}

export async function fetchAuthStatus(): Promise<AuthStatusResponse> {
  const res = await fetch('/api/auth/status', {
    method: 'GET',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw await parseErrorResponse(res);
  }
  return (await res.json()) as AuthStatusResponse;
}

export interface AuthSessionResponse {
  token: string;
  expiresAt: string;
  user: UserAccount;
}

export async function claimInitialAdmin(password: string): Promise<AuthSessionResponse> {
  const res = await fetch('/api/auth/claim-admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) {
    throw await parseErrorResponse(res);
  }
  const data = (await res.json()) as AuthSessionResponse;
  inMemoryToken = data.token;
  return data;
}

export async function loginWithCredentials(
  username: string,
  password: string
): Promise<AuthSessionResponse> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) {
    throw await parseErrorResponse(res);
  }
  const data = (await res.json()) as AuthSessionResponse;
  inMemoryToken = data.token;
  return data;
}

export async function logoutSession(): Promise<void> {
  const token = inMemoryToken;
  inMemoryToken = null;
  if (!token) return;
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  } catch {
    // Token is already cleared from memory
  }
}

export async function fetchBootstrap(): Promise<BootstrapResponse> {
  return authenticatedFetch<BootstrapResponse>('/api/bootstrap', {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function changeOwnPassword(
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; message: string }> {
  return authenticatedFetch<{ ok: boolean; message: string }>('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export interface PasswordPolicyCheck {
  id: string;
  label: string;
  passed: boolean;
}

export function validatePasswordClientPolicy(password: string): {
  valid: boolean;
  checks: PasswordPolicyCheck[];
} {
  const checks: PasswordPolicyCheck[] = [
    { id: 'length', label: 'Minimal 10 karakter', passed: password.length >= 10 },
    { id: 'upper', label: 'Huruf kapital (A-Z)', passed: /[A-Z]/.test(password) },
    { id: 'lower', label: 'Huruf kecil (a-z)', passed: /[a-z]/.test(password) },
    { id: 'digit', label: 'Angka (0-9)', passed: /[0-9]/.test(password) },
    { id: 'symbol', label: 'Simbol (!@#$% dll.)', passed: /[^A-Za-z0-9]/.test(password) },
  ];
  return {
    valid: checks.every((c) => c.passed),
    checks,
  };
}
