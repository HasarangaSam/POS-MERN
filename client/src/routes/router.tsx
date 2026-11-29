import { createBrowserRouter, type RouteObject } from 'react-router';
import { AuthGate } from '@/features/auth/AuthGate';
import { LoginPage } from '@/features/auth/LoginPage';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { CatalogPage } from '@/features/catalog/CatalogPage';
import { HomePage } from './HomePage';

// Feature routes (pos, sales, …) go under RequireAuth as they are built.
export const routes: RouteObject[] = [
  {
    element: <AuthGate />,
    children: [
      { path: '/login', element: <LoginPage /> },
      {
        element: <RequireAuth />,
        children: [{ path: '/', element: <HomePage /> }],
      },
      {
        element: <RequireAuth roles={['admin']} />,
        children: [{ path: '/catalog', element: <CatalogPage /> }],
      },
    ],
  },
];

export const router = createBrowserRouter(routes);
