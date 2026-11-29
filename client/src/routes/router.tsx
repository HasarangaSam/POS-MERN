import { createBrowserRouter, type RouteObject } from 'react-router';
import { AuthGate } from '@/features/auth/AuthGate';
import { LoginPage } from '@/features/auth/LoginPage';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { HomePage } from './HomePage';

// Feature routes (pos, products, …) go under RequireAuth as they are built.
export const routes: RouteObject[] = [
  {
    element: <AuthGate />,
    children: [
      { path: '/login', element: <LoginPage /> },
      {
        element: <RequireAuth />,
        children: [{ path: '/', element: <HomePage /> }],
      },
    ],
  },
];

export const router = createBrowserRouter(routes);
