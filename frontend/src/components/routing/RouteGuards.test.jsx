import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ProtectedRoute from './ProtectedRoute';
import AdminRoute from './AdminRoute';
import GuestOnlyRoute from './GuestOnlyRoute';
import * as AuthContextModule from '../../context/AuthContext';
import { ToastProvider } from '../ui/Toast';

vi.mock('../../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

function LocationDisplay() {
  const location = useLocation();
  return (
    <div>
      <div data-testid="location-path">{location.pathname}</div>
      <div data-testid="location-state">
        {location.state?.from ? location.state.from.pathname : 'none'}
      </div>
    </div>
  );
}

describe('Route Guards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('ProtectedRoute', () => {
    it('shows full-page spinner when status is loading', () => {
      AuthContextModule.useAuth.mockReturnValue({
        status: 'loading',
        user: null,
      });

      render(
        <MemoryRouter initialEntries={['/orders']}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/orders" element={<div>Orders Page</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByRole('status')).toBeInTheDocument();
      expect(screen.queryByText('Orders Page')).not.toBeInTheDocument();
    });

    it('redirects guest to /login with original location in state.from', () => {
      AuthContextModule.useAuth.mockReturnValue({
        status: 'guest',
        user: null,
      });

      render(
        <MemoryRouter initialEntries={['/orders']}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/orders" element={<div>Orders Page</div>} />
            </Route>
            <Route path="/login" element={<LocationDisplay />} />
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByTestId('location-path')).toHaveTextContent('/login');
      expect(screen.getByTestId('location-state')).toHaveTextContent('/orders');
      expect(screen.queryByText('Orders Page')).not.toBeInTheDocument();
    });

    it('renders outlet when user is authenticated', () => {
      AuthContextModule.useAuth.mockReturnValue({
        status: 'authenticated',
        user: { id: 1, name: 'Alice', role: 'CUSTOMER' },
      });

      render(
        <MemoryRouter initialEntries={['/orders']}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/orders" element={<div>Orders Page</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByText('Orders Page')).toBeInTheDocument();
    });
  });

  describe('AdminRoute', () => {
    it('redirects a CUSTOMER user to / and shows an error toast', () => {
      AuthContextModule.useAuth.mockReturnValue({
        status: 'authenticated',
        user: { id: 1, name: 'Alice', role: 'CUSTOMER' },
      });

      render(
        <ToastProvider>
          <MemoryRouter initialEntries={['/admin']}>
            <Routes>
              <Route element={<AdminRoute />}>
                <Route path="/admin" element={<div>Admin Page</div>} />
              </Route>
              <Route path="/" element={<LocationDisplay />} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      );

      expect(screen.getByTestId('location-path')).toHaveTextContent('/');
      expect(screen.queryByText('Admin Page')).not.toBeInTheDocument();
      expect(
        screen.getByText("You don't have access to that page.")
      ).toBeInTheDocument();
    });

    it('renders admin page when user is ADMIN', () => {
      AuthContextModule.useAuth.mockReturnValue({
        status: 'authenticated',
        user: { id: 2, name: 'Admin User', role: 'ADMIN' },
      });

      render(
        <ToastProvider>
          <MemoryRouter initialEntries={['/admin']}>
            <Routes>
              <Route element={<AdminRoute />}>
                <Route path="/admin" element={<div>Admin Page</div>} />
              </Route>
              <Route path="/" element={<div>Home</div>} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      );

      expect(screen.getByText('Admin Page')).toBeInTheDocument();
    });

    it('redirects guest to /login', () => {
      AuthContextModule.useAuth.mockReturnValue({
        status: 'guest',
        user: null,
      });

      render(
        <ToastProvider>
          <MemoryRouter initialEntries={['/admin']}>
            <Routes>
              <Route element={<AdminRoute />}>
                <Route path="/admin" element={<div>Admin Page</div>} />
              </Route>
              <Route path="/login" element={<LocationDisplay />} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      );

      expect(screen.getByTestId('location-path')).toHaveTextContent('/login');
    });
  });

  describe('GuestOnlyRoute', () => {
    it('redirects an authenticated user visiting /login to /', () => {
      AuthContextModule.useAuth.mockReturnValue({
        status: 'authenticated',
        user: { id: 1, name: 'Alice', role: 'CUSTOMER' },
      });

      render(
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route element={<GuestOnlyRoute />}>
              <Route path="/login" element={<div>Login Page</div>} />
            </Route>
            <Route path="/" element={<LocationDisplay />} />
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByTestId('location-path')).toHaveTextContent('/');
      expect(screen.queryByText('Login Page')).not.toBeInTheDocument();
    });

    it('renders the guest page when user is a guest', () => {
      AuthContextModule.useAuth.mockReturnValue({
        status: 'guest',
        user: null,
      });

      render(
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route element={<GuestOnlyRoute />}>
              <Route path="/login" element={<div>Login Page</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByText('Login Page')).toBeInTheDocument();
    });
  });
});
