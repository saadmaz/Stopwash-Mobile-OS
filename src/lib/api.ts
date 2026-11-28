import { clearSession, getSession } from './session';

export const API_URL =
  (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8080';

/** API error with the stable code from STOPWASH OS (`{ error: { code, message, details } }`). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Plain-language messages for the codes staff are likely to hit on a phone. */
const FRIENDLY: Record<string, string> = {
  UNAUTHENTICATED: 'Your session has ended. Sign in again.',
  FORBIDDEN: "Your role can't do this.",
  PIN_INVALID: 'Wrong PIN. Try again.',
  PIN_LOCKED: 'Too many wrong PINs. Ask a manager, or wait and try again.',
  DEVICE_INVALID: 'This phone is not paired correctly. Pair it again.',
  SHIFT_NOT_OPEN: 'No shift is open at this location. Open one at the counter first.',
  OVERRIDE_REQUIRED: 'This needs a manager PIN.',
  OVERRIDE_INVALID: 'The manager PIN is not valid.',
  RATE_LIMITED: 'Too many attempts. Wait a minute and try again.',
  NETWORK: 'No connection to STOPWASH OS. Check the internet and try again.',
};

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return FRIENDLY[err.code] ?? err.message;
  return err instanceof Error ? err.message : 'Something went wrong.';
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  /** Required by the API on state and money writes. Reuse the same key when retrying. */
  idempotencyKey?: string;
  auth?: boolean;
  signal?: AbortSignal;
}

type Listener = () => void;
const unauthenticatedListeners = new Set<Listener>();

/** Called when the API rejects the token, so the shell can return to the PIN screen. */
export function subscribeUnauthenticated(l: Listener): () => void {
  unauthenticatedListeners.add(l);
  return () => {
    unauthenticatedListeners.delete(l);
  };
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const url = new URL(path, API_URL);
  for (const [k, v] of Object.entries(opts.query ?? {})) {
    if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
  }
  const headers: Record<string, string> = { accept: 'application/json' };
  if (opts.body !== undefined) headers['content-type'] = 'application/json';
  if (opts.idempotencyKey) headers['idempotency-key'] = opts.idempotencyKey;
  if (opts.auth !== false) {
    const s = getSession();
    if (s) headers.authorization = `Bearer ${s.token}`;
  }

  let res: Response;
  try {
    res = await fetch(url, {
      method: opts.method ?? (opts.body === undefined ? 'GET' : 'POST'),
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: opts.signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(0, 'NETWORK', 'Network request failed');
  }

  const text = await res.text();
  const data: unknown = text ? safeJson(text) : null;
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string; details?: unknown } } | null)
      ?.error;
    const apiErr = new ApiError(
      res.status,
      err?.code ?? `HTTP_${res.status}`,
      err?.message ?? res.statusText,
      err?.details,
    );
    if (apiErr.code === 'UNAUTHENTICATED' && opts.auth !== false) {
      clearSession();
      unauthenticatedListeners.forEach((l) => l());
    }
    throw apiErr;
  }
  return data as T;
}

/** True for failures worth retrying with the same idempotency key (offline, 5xx, rate limit). */
export function isTransient(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 0 || err.status >= 500 || err.status === 429);
}

export const newKey = () => crypto.randomUUID();
