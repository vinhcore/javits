/**
 * Typed fetch client for `apps/api`.
 * - Adds Authorization header from auth store
 * - Auto-refresh on 401 (single-flight)
 * - Throws ApiError with code + message on failure
 */
import { useAuthStore } from './auth-store';

const BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:3001';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface SuccessEnvelope<T> {
  ok: true;
  data: T;
}
interface FailureEnvelope {
  ok: false;
  error: { code: string; message: string; details?: unknown };
}
type Envelope<T> = SuccessEnvelope<T> | FailureEnvelope;

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  /** Skip auth header (for /auth/login etc.) */
  skipAuth?: boolean;
}

let refreshInFlight: Promise<void> | null = null;

async function doRefresh(): Promise<void> {
  const refresh = useAuthStore.getState().refresh;
  if (!refresh) throw new ApiError(401, 'NO_REFRESH', 'No refresh token');

  const res = await fetch(`${BASE_URL}/api/v1/auth/refresh`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ refresh }),
  });
  const json = (await res.json()) as Envelope<{ access: string; refresh: string }>;
  if (!res.ok || !json.ok) {
    useAuthStore.getState().clear();
    throw new ApiError(res.status, 'REFRESH_FAILED', 'Session expired');
  }
  useAuthStore.getState().setTokens(json.data.access, json.data.refresh);
}

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { body, skipAuth, headers, ...rest } = opts;
  const url = `${BASE_URL}${path}`;
  const init: RequestInit = {
    ...rest,
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      ...(headers as Record<string, string> | undefined),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  };

  if (!skipAuth) {
    const access = useAuthStore.getState().access;
    if (access) (init.headers as Record<string, string>)['authorization'] = `Bearer ${access}`;
  }

  let res = await fetch(url, init);

  if (res.status === 401 && !skipAuth) {
    refreshInFlight ??= doRefresh().finally(() => {
      refreshInFlight = null;
    });
    try {
      await refreshInFlight;
      const newAccess = useAuthStore.getState().access;
      if (newAccess)
        (init.headers as Record<string, string>)['authorization'] = `Bearer ${newAccess}`;
      res = await fetch(url, init);
    } catch {
      // refresh failed → already cleared store; let original 401 surface
    }
  }

  const text = await res.text();
  let json: Envelope<T> | null = null;
  try {
    json = text ? (JSON.parse(text) as Envelope<T>) : null;
  } catch {
    /* non-JSON body */
  }

  if (!res.ok || !json || !json.ok) {
    const err = json && !json.ok ? json.error : null;
    throw new ApiError(
      res.status,
      err?.code ?? 'NETWORK_ERROR',
      err?.message ?? `Request failed (${res.status})`,
      err?.details,
    );
  }

  return json.data;
}

export const api = {
  get: <T>(path: string, opts?: Omit<RequestOptions, 'body'>) =>
    request<T>(path, { ...opts, method: 'GET' }),
  post: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>(path, { ...opts, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>(path, { ...opts, method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>(path, { ...opts, method: 'PATCH', body }),
  delete: <T>(path: string, opts?: RequestOptions) =>
    request<T>(path, { ...opts, method: 'DELETE' }),
};
