import { useEffect } from 'react';
import { Outlet } from 'react-router';
import { refreshSession } from '@/lib/api';
import { useAuth } from '@/store/authStore';

/**
 * Root layout. On first load the access token is gone (memory only), so try a silent
 * refresh with the httpOnly cookie before rendering any route.
 */
export function AuthGate() {
  const status = useAuth((s) => s.status);

  useEffect(() => {
    // refreshSession() is single-flight, so StrictMode's double effect sends one request.
    if (status === 'unknown') void refreshSession();
  }, [status]);

  if (status === 'unknown') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="grid min-h-screen place-items-center text-fg-muted"
      >
        Loading…
      </div>
    );
  }
  return <Outlet />;
}
