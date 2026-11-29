import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { Button, Card, Input } from '@/components/ui';
import { useMutation } from '@/lib/api';
import { useAuth } from '@/store/authStore';
import { login } from './authApi';
import type { LoginRedirectState } from './RequireAuth';

function safeRedirect(state: unknown): string {
  const from = (state as LoginRedirectState | null)?.from;
  // Only same-app paths; never `//evil.com`.
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/';
}

export function LoginPage() {
  const user = useAuth((s) => s.user);
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { run, loading, error } = useMutation(login);
  const target = safeRedirect(location.state);

  if (user) return <Navigate to={target} replace />;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const session = await run({ email: email.trim(), password });
    if (session) {
      setPassword('');
      void navigate(target, { replace: true });
    }
  }

  return (
    <main className="grid min-h-screen place-items-center p-4">
      <Card padding="lg" className="w-full max-w-sm" aria-labelledby="login-title">
        <p className="text-xs font-semibold tracking-wide text-primary-600 uppercase">
          Stationery POS
        </p>
        <h1 id="login-title" className="mt-1 text-xl font-semibold">
          Sign in
        </h1>

        <form className="mt-6 flex flex-col gap-4" onSubmit={onSubmit} noValidate>
          <Input
            label="Email"
            type="email"
            name="email"
            autoComplete="username"
            autoFocus
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label="Password"
            type="password"
            name="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          {error && (
            <p role="alert" className="rounded-sm bg-danger-50 px-3 py-2 text-danger-700">
              {error}
            </p>
          )}

          <Button
            type="submit"
            size="lg"
            loading={loading}
            disabled={!email.trim() || !password}
            className="mt-2 w-full"
          >
            Sign in
          </Button>
        </form>
      </Card>
    </main>
  );
}
