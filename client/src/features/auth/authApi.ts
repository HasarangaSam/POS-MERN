import { api, unwrap } from '@/lib/api';
import { useAuth } from '@/store/authStore';
import type { AuthSession, LoginRequest } from '@/types/api';

export async function login(body: LoginRequest): Promise<AuthSession> {
  const session = unwrap(await api.post<{ data: AuthSession }>('/auth/login', body));
  useAuth.getState().setSession(session);
  return session;
}

/** Always clears local state, even if the server call fails (e.g. offline). */
export async function logout(): Promise<void> {
  try {
    await api.post('/auth/logout');
  } finally {
    useAuth.getState().clear();
  }
}
