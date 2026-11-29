import axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AuthSession } from '@/types/api';

type Handler = (config: InternalAxiosRequestConfig) => { status: number; data?: unknown };
let handler: Handler = () => ({ status: 200 });
const calls: { url: string | undefined; auth: unknown }[] = [];

// Installed before lib/api creates its instances, so both pick it up.
axios.defaults.adapter = async (config) => {
  calls.push({ url: config.url, auth: config.headers.get('Authorization') });
  const { status, data } = handler(config);
  const response: AxiosResponse = { data, status, statusText: '', headers: {}, config };
  if (status >= 400) throw new AxiosError('fail', undefined, config, {}, response);
  return response;
};

const { api, refreshSession, getErrorMessage } = await import('./api');
const { useAuth } = await import('@/store/authStore');

const session: AuthSession = {
  accessToken: 'fresh',
  user: { id: '1', email: 'a@b.co', name: 'A', role: 'cashier' },
};

beforeEach(() => {
  calls.length = 0;
  useAuth.setState({ status: 'authenticated', accessToken: 'stale', user: session.user });
});

describe('api client', () => {
  it('attaches the in-memory access token', async () => {
    handler = () => ({ status: 200, data: { data: 1 } });
    await api.get('/thing');
    expect(calls[0]?.auth).toBe('Bearer stale');
  });

  it('on 401 refreshes once, then retries every queued request with the new token', async () => {
    handler = (config) => {
      if (config.url === '/auth/refresh') return { status: 200, data: { data: session } };
      const ok = config.headers.get('Authorization') === 'Bearer fresh';
      return ok ? { status: 200, data: { data: config.url } } : { status: 401 };
    };

    const results = await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')]);

    expect(results.map((r) => r.data.data)).toEqual(['/a', '/b', '/c']);
    expect(calls.filter((c) => c.url === '/auth/refresh')).toHaveLength(1);
    expect(useAuth.getState().accessToken).toBe('fresh');
  });

  it('clears the session and rejects when refresh fails', async () => {
    handler = () => ({ status: 401 });
    await expect(api.get('/a')).rejects.toBeInstanceOf(AxiosError);
    expect(useAuth.getState()).toMatchObject({
      status: 'anonymous',
      accessToken: null,
      user: null,
    });
  });

  it('keeps the local session when refresh fails for a non-401 reason', async () => {
    handler = (config) => (config.url === '/auth/refresh' ? { status: 503 } : { status: 401 });
    await expect(api.get('/a')).rejects.toBeInstanceOf(AxiosError);
    expect(useAuth.getState()).toMatchObject({ status: 'authenticated', accessToken: 'stale' });
  });

  it('does not try to refresh on a 401 from an auth endpoint', async () => {
    handler = () => ({ status: 401, data: { error: { code: 'UNAUTHORIZED', message: 'Nope' } } });
    const err: unknown = await api.post('/auth/login', {}).catch((e: unknown) => e);
    expect(calls.map((c) => c.url)).toEqual(['/auth/login']);
    expect(getErrorMessage(err)).toBe('Nope');
  });

  it('refreshSession is single-flight', async () => {
    handler = () => ({ status: 200, data: { data: session } });
    const [a, b] = await Promise.all([refreshSession(), refreshSession()]);
    expect(a).toBe('fresh');
    expect(b).toBe('fresh');
    expect(calls).toHaveLength(1);
  });
});
