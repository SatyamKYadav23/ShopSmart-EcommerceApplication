import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import AppRoutes from './routes';
import * as AuthContextModule from './context/AuthContext';
import { ToastProvider } from './components/ui/Toast';
import * as AdminApi from './api/admin';

vi.mock('./context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('./api/admin', () => ({
  getAdminStats: vi.fn(),
}));

vi.mock('./hooks/useCategories', () => ({
  default: () => ({ categories: [], loading: false, error: null }),
}));

vi.mock('./context/CartContext', () => ({
  useCart: () => ({ cart: null, itemCount: 0, loading: false }),
}));

vi.mock('./context/WishlistContext', () => ({
  useWishlist: () => ({ wishlistIds: new Set(), isInWishlist: () => false }),
}));

vi.mock('./hooks/useHomeRecommendations', () => ({
  default: () => ({
    data: { sections: [] },
    loading: false,
    error: null,
    reload: vi.fn(),
    quietReload: vi.fn(),
    lastLoadedAt: Date.now(),
    isRefreshing: false,
  }),
}));

describe('Admin Route Guards in AppRoutes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    AdminApi.getAdminStats.mockResolvedValue({
      totalUsers: 10,
      totalOrders: 20,
      totalRevenue: 5000,
      lowStockThreshold: 5,
      lowStockCount: 2,
      ordersByStatus: { PLACED: 5, SHIPPED: 5, DELIVERED: 8, CANCELLED: 2 },
      topProducts: [],
      lowStockProducts: [],
      salesLast7Days: [],
    });
  });

  it('redirects guest visiting /admin to /login', async () => {
    AuthContextModule.useAuth.mockReturnValue({
      status: 'guest',
      user: null,
      isAuthenticated: false,
      isLoading: false,
    });

    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <AppRoutes />
        </MemoryRouter>
      </ToastProvider>
    );

    // Guest should be redirected to Login page (heading is "Welcome back")
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Welcome back/i })).toBeInTheDocument();
    });
    expect(screen.queryByRole('heading', { name: 'Dashboard' })).not.toBeInTheDocument();
  });

  it('redirects CUSTOMER visiting /admin away to /', async () => {
    AuthContextModule.useAuth.mockReturnValue({
      status: 'authenticated',
      user: { id: 10, name: 'Customer Bob', role: 'CUSTOMER' },
      isAuthenticated: true,
      isLoading: false,
    });

    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <AppRoutes />
        </MemoryRouter>
      </ToastProvider>
    );

    // Customer redirected away from /admin to Home with toast
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Dashboard' })).not.toBeInTheDocument();
      expect(screen.getByText("You don't have access to that page.")).toBeInTheDocument();
    });
  });

  it('renders dashboard when ADMIN visits /admin', async () => {
    AuthContextModule.useAuth.mockReturnValue({
      status: 'authenticated',
      user: { id: 1, name: 'Admin Alice', role: 'ADMIN' },
      isAuthenticated: true,
      isLoading: false,
      logout: vi.fn(),
    });

    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <AppRoutes />
        </MemoryRouter>
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    });
    expect(screen.getByText('Total Revenue')).toBeInTheDocument();
  });

  it('renders placeholder pages for sub-routes under /admin', async () => {
    AuthContextModule.useAuth.mockReturnValue({
      status: 'authenticated',
      user: { id: 1, name: 'Admin Alice', role: 'ADMIN' },
      isAuthenticated: true,
      isLoading: false,
      logout: vi.fn(),
    });

    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/admin/products']}>
          <AppRoutes />
        </MemoryRouter>
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Products' })).toBeInTheDocument();
      expect(screen.getByText('Coming soon')).toBeInTheDocument();
    });
  });
});
