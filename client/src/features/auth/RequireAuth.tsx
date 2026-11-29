import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/store/authStore';
import type { Role } from '@/types/api';

export type LoginRedirectState = { from?: string };

/**
 * Guards child routes. Redirects anonymous users to /login (remembering where they were),
 * and users without one of `roles` to the home page. UX only: the server enforces RBAC.
 */
export function RequireAuth({ roles }: { roles?: Role[] }) {
  const user = useAuth((s) => s.user);
  const location = useLocation();

  if (!user) {
    const state: LoginRedirectState = { from: location.pathname + location.search };
    return <Navigate to="/login" replace state={state} />;
  }
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <Outlet />;
}
