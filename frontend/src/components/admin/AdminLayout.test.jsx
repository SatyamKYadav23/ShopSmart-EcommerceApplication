import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import AdminLayout from './AdminLayout';
import * as AuthContextModule from '../../context/AuthContext';
import { ToastProvider } from '../ui/Toast';

vi.mock('../../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

describe('AdminLayout component', () => {
  const mockLogout = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    AuthContextModule.useAuth.mockReturnValue({
      user: { id: 1, name: 'Admin Satyam', role: 'ADMIN' },
      logout: mockLogout,
    });
  });

  function renderLayout(initialRoute = '/admin') {
    return render(
      <ToastProvider>
        <MemoryRouter initialEntries={[initialRoute]}>
          <Routes>
            <Route element={<AdminLayout />}>
              <Route path="/admin" element={<div>Dashboard Outlet</div>} />
              <Route path="/admin/products" element={<div>Products Outlet</div>} />
              <Route path="/admin/orders" element={<div>Orders Outlet</div>} />
              <Route path="/admin/categories" element={<div>Categories Outlet</div>} />
            </Route>
            <Route path="/" element={<div>Storefront Home</div>} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    );
  }

  it('renders all nav links and marks current link with aria-current="page"', () => {
    renderLayout('/admin');

    const dashboardLinks = screen.getAllByRole('link', { name: /Dashboard/i });
    expect(dashboardLinks.length).toBeGreaterThan(0);
    expect(dashboardLinks[0]).toHaveAttribute('aria-current', 'page');

    const productsLinks = screen.getAllByRole('link', { name: /Products/i });
    expect(productsLinks.length).toBeGreaterThan(0);
    expect(productsLinks[0]).not.toHaveAttribute('aria-current');

    expect(screen.getAllByRole('link', { name: /Orders/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /Categories/i }).length).toBeGreaterThan(0);
  });

  it('marks Products as current when on /admin/products', () => {
    renderLayout('/admin/products');

    const productsLinks = screen.getAllByRole('link', { name: /Products/i });
    expect(productsLinks[0]).toHaveAttribute('aria-current', 'page');

    const dashboardLinks = screen.getAllByRole('link', { name: /Dashboard/i });
    expect(dashboardLinks[0]).not.toHaveAttribute('aria-current');
  });

  it('hides customer navbar and footer', () => {
    renderLayout('/admin');

    // Customer navbar has search input and specific customer links
    expect(screen.queryByPlaceholderText(/Search products/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
  });

  it('"Back to store" links to "/"', () => {
    renderLayout('/admin');

    const backLinks = screen.getAllByRole('link', { name: /Back to store/i });
    expect(backLinks.length).toBeGreaterThan(0);
    expect(backLinks[0]).toHaveAttribute('href', '/');
  });

  it('Logout clears the session and shows toast', async () => {
    const user = userEvent.setup();
    renderLayout('/admin');

    const logoutButtons = screen.getAllByRole('button', { name: /Logout/i });
    expect(logoutButtons.length).toBeGreaterThan(0);

    await user.click(logoutButtons[0]);

    expect(mockLogout).toHaveBeenCalledTimes(1);
    expect(screen.getByText('You have been logged out.')).toBeInTheDocument();
  });

  it('mobile menu button opens Drawer and clicking a link closes it', async () => {
    const user = userEvent.setup();
    renderLayout('/admin');

    // Drawer is closed initially
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Click mobile menu button
    const menuButton = screen.getByRole('button', { name: /Open menu/i });
    await user.click(menuButton);

    // Drawer is now open
    const drawer = screen.getByRole('dialog');
    expect(drawer).toBeInTheDocument();

    // Click a nav link inside the drawer
    const productsInDrawer = screen.getAllByRole('link', { name: /Products/i });
    await user.click(productsInDrawer[productsInDrawer.length - 1]);

    // Drawer closes
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
