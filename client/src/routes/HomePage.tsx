import { useState } from 'react';
import { Button, Card } from '@/components/ui';
import { logout } from '@/features/auth/authApi';
import { useAuth } from '@/store/authStore';

export function HomePage() {
  const user = useAuth((s) => s.user);
  const [signingOut, setSigningOut] = useState(false);

  async function onSignOut() {
    setSigningOut(true);
    try {
      await logout();
    } catch {
      // Local session is already cleared; nothing else to do.
    }
  }

  return (
    <main className="grid min-h-screen place-items-center p-4">
      <Card padding="lg" className="w-full max-w-md">
        <p className="text-xs font-semibold tracking-wide text-primary-600 uppercase">
          Stationery POS
        </p>
        <h1 className="mt-1 text-xl font-semibold">Welcome, {user?.name}</h1>
        <p className="mt-2 text-fg-muted">
          Signed in as {user?.email} ({user?.role}). The POS screen comes next.
        </p>
        <Button variant="secondary" className="mt-6" loading={signingOut} onClick={onSignOut}>
          Sign out
        </Button>
      </Card>
    </main>
  );
}
