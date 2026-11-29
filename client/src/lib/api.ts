import axios, { AxiosError, type AxiosResponse } from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/store/authStore';
import type { ApiErrorBody, AuthSession } from '@/types/api';

declare module 'axios' {
  interface InternalAxiosRequestConfig {
    /** Set once a request has been retried after a refresh, to avoid loops. */
    _retried?: boolean;
  }
}

const baseURL: string = import.meta.env.VITE_API_URL ?? '/api/v1';

/** Raw client without interceptors. Used for refresh so it can't recurse. */
const bare = axios.create({ baseURL, withCredentials: true });

export const api = axios.create({ baseURL, withCredentials: true });

api.interceptors.request.use((config) => {
  const token = useAuth.getState().accessToken;
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
});

let inFlight: Promise<string | null> | null = null;

/**
 * Exchanges the httpOnly refresh cookie for a new access token. Concurrent callers share
 * one request: the server rotates tokens and treats a replayed one as theft.
 */
export function refreshSession(): Promise<string | null> {
  inFlight ??= withCrossTabLock(doRefresh).finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function doRefresh(): Promise<string | null> {
  try {
    const res = await bare.post<{ data: AuthSession }>('/auth/refresh');
    useAuth.getState().setSession(res.data.data);
    return res.data.data.accessToken;
  } catch (err) {
    // Only a 401 means the session is gone. On network errors / 429 / 5xx keep the user
    // signed in locally; the next request will retry.
    const status = err instanceof AxiosError ? err.response?.status : undefined;
    if (status === 401 || useAuth.getState().status === 'unknown') useAuth.getState().clear();
    return null;
  }
}

/**
 * Tabs share the cookie, so serialise refreshes browser-wide: the second tab then sends the
 * already-rotated cookie instead of replaying the old one.
 */
function withCrossTabLock<T>(fn: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && 'locks' in navigator) {
    return navigator.locks.request('pos-auth-refresh', fn);
  }
  return fn();
}

api.interceptors.response.use(undefined, async (error: unknown) => {
  if (!(error instanceof AxiosError) || !error.config) throw error;
  const { config } = error;
  const isAuthCall = config.url?.startsWith('/auth/') ?? false;
  if (error.response?.status !== 401 || config._retried || isAuthCall) throw error;

  config._retried = true;
  const token = await refreshSession();
  if (!token) throw error;
  config.headers.set('Authorization', `Bearer ${token}`);
  return api.request(config);
});

/** User-facing message from any thrown value. */
export function getErrorMessage(err: unknown): string {
  if (err instanceof AxiosError) {
    const body = err.response?.data as Partial<ApiErrorBody> | undefined;
    if (body?.error?.message) return body.error.message;
    if (!err.response) return 'Cannot reach the server. Check your connection.';
  }
  return 'Something went wrong';
}

/** Unwraps `{ data }` from an API response. */
export function unwrap<T>(res: AxiosResponse<{ data: T }>): T {
  return res.data.data;
}

type DepValue = string | number | boolean | null | undefined;

/**
 * Read hook: runs `fn` on mount and whenever `deps` change (primitives only), or on `reload()`.
 * Keeps the previous `data` while a new request is loading, so tables don't flash empty.
 * Responses from superseded requests are ignored.
 */
export function useApi<T>(fn: () => Promise<T>, deps: readonly DepValue[]) {
  const [nonce, setNonce] = useState(0);
  const key = JSON.stringify([...deps, nonce]);
  const [result, setResult] = useState<{
    key: string | null;
    data: T | undefined;
    error: string | null;
  }>({ key: null, data: undefined, error: null });

  useEffect(() => {
    let active = true;
    fn().then(
      (data) => {
        if (active) setResult({ key, data, error: null });
      },
      (err: unknown) => {
        if (active) setResult((r) => ({ key, data: r.data, error: getErrorMessage(err) }));
      },
    );
    return () => {
      active = false;
    };
    // `key` encodes every input; `fn` is a fresh closure each render by design.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const settled = result.key === key;
  return { data: result.data, error: settled ? result.error : null, loading: !settled, reload };
}

/** Write hook: `run(args)` resolves with the result, or `undefined` on error (see `error`). */
export function useMutation<A, T>(fn: (args: A) => Promise<T>) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async (args: A): Promise<T | undefined> => {
      setLoading(true);
      setError(null);
      try {
        return await fn(args);
      } catch (err) {
        setError(getErrorMessage(err));
        return undefined;
      } finally {
        setLoading(false);
      }
    },
    [fn],
  );

  return { run, loading, error, reset: () => setError(null) };
}
