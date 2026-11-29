import { create } from 'zustand';
import type { AuthSession, User } from '@/types/api';

/**
 * `unknown` until the first silent refresh on app load has resolved.
 * The access token lives only here (memory). Never persist it.
 */
export type AuthStatus = 'unknown' | 'authenticated' | 'anonymous';

type AuthState = {
  status: AuthStatus;
  accessToken: string | null;
  user: User | null;
  setSession: (session: AuthSession) => void;
  clear: () => void;
};

export const useAuth = create<AuthState>()((set) => ({
  status: 'unknown',
  accessToken: null,
  user: null,
  setSession: ({ accessToken, user }) => set({ status: 'authenticated', accessToken, user }),
  clear: () => set({ status: 'anonymous', accessToken: null, user: null }),
}));
