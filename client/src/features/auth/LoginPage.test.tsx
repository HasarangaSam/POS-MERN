import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth } from '@/store/authStore';
import type { AuthSession } from '@/types/api';
import { LoginPage } from './LoginPage';
import { RequireAuth } from './RequireAuth';
import { login } from './authApi';

vi.mock('./authApi', () => ({ login: vi.fn(), logout: vi.fn() }));
const loginMock = vi.mocked(login);

const session: AuthSession = {
  accessToken: 'tok',
  user: { id: '1', email: 'admin@example.com', name: 'Admin', role: 'admin' },
};

function renderApp(initialPath: string) {
  const router = createMemoryRouter(
    [
      { path: '/login', element: <LoginPage /> },
      {
        element: <RequireAuth />,
        children: [
          { path: '/', element: <h1>Home</h1> },
          { path: '/sales', element: <h1>Sales</h1> },
        ],
      },
      {
        element: <RequireAuth roles={['admin']} />,
        children: [{ path: '/admin', element: <h1>Admin area</h1> }],
      },
    ],
    { initialEntries: [initialPath] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  loginMock.mockReset();
  useAuth.setState({ status: 'anonymous', accessToken: null, user: null });
});

describe('LoginPage + RequireAuth', () => {
  it('redirects anonymous users to login, then back to where they were', async () => {
    loginMock.mockImplementation(async () => {
      useAuth.getState().setSession(session);
      return session;
    });
    const user = userEvent.setup();
    const router = renderApp('/sales');

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Email'), ' admin@example.com ');
    await user.type(screen.getByLabelText('Password'), 'secret');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(loginMock).toHaveBeenCalledWith({ email: 'admin@example.com', password: 'secret' });
    expect(await screen.findByRole('heading', { name: 'Sales' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/sales');
  });

  it('shows the server error and keeps the user on the page', async () => {
    const config = { headers: {} } as InternalAxiosRequestConfig;
    const response = {
      status: 401,
      data: { error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' } },
    } as AxiosResponse;
    loginMock.mockRejectedValue(new AxiosError('401', undefined, config, {}, response));
    const user = userEvent.setup();
    renderApp('/login');

    await user.type(screen.getByLabelText('Email'), 'a@b.co');
    await user.type(screen.getByLabelText('Password'), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });

  it('disables submit until both fields are filled', async () => {
    const user = userEvent.setup();
    renderApp('/login');
    const submit = screen.getByRole('button', { name: 'Sign in' });
    expect(submit).toBeDisabled();
    await user.type(screen.getByLabelText('Email'), 'a@b.co');
    expect(submit).toBeDisabled();
    await user.type(screen.getByLabelText('Password'), 'x');
    expect(submit).toBeEnabled();
  });

  it('sends a cashier away from admin-only routes', async () => {
    useAuth.getState().setSession({ ...session, user: { ...session.user, role: 'cashier' } });
    renderApp('/admin');
    expect(await screen.findByRole('heading', { name: 'Home' })).toBeInTheDocument();
  });

  it('ignores an off-site redirect target', async () => {
    useAuth.getState().setSession(session);
    const router = createMemoryRouter(
      [
        { path: '/login', element: <LoginPage /> },
        { path: '/', element: <h1>Home</h1> },
      ],
      { initialEntries: [{ pathname: '/login', state: { from: '//evil.example' } }] },
    );
    render(<RouterProvider router={router} />);
    expect(await screen.findByRole('heading', { name: 'Home' })).toBeInTheDocument();
  });
});
