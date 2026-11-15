import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Navbar from './Navbar';
import * as AuthContextModule from '../../context/AuthContext';
import * as CartContextModule from '../../context/CartContext';
import { ToastProvider } from '../ui/Toast';

vi.mock('../../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../../context/CartContext', () => ({
  useCart: vi.fn(),
}));

function LocationDisplay() {
  const location = useLocation();
  return (
    <div>
      <div data-testid="location-path">{location.pathname}</div>
      <div data-testid="location-search">{location.search}</div>
    </div>
  );
}

function renderNavbar(initialEntries = ['/']) {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={initialEntries}>
        <Navbar />
        <LocationDisplay />
        <Routes>
          <Route path="*" element={null} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>
  );
}

describe('Navbar component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    AuthContextModule.useAuth.mockReturnValue({
      user: null,
      isAuthenticated: false,
      logout: vi.fn(),
    });
    CartContextModule.useCart.mockReturnValue({
      itemCount: 0,
      cart: { items: [], subtotal: 0, itemCount: 0 },
    });
  });

  it('renders Log in and Sign up buttons for a guest, with no cart badge', () => {
    renderNavbar();

    expect(screen.getByRole('button', { name: /log in/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign up/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cart, 0 items' })).toBeInTheDocument();
    // Badge hidden when itemCount is 0
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });

  it('renders user initials and opens menu with Orders, Wishlist, Logout for authenticated customer', () => {
    const mockLogout = vi.fn();
    AuthContextModule.useAuth.mockReturnValue({
      user: { name: 'Alice Smith', email: 'alice@example.com', role: 'CUSTOMER' },
      isAuthenticated: true,
      logout: mockLogout,
    });

    renderNavbar();

    const menuBtn = screen.getByRole('button', { name: /user menu/i });
    expect(menuBtn).toBeInTheDocument();
    expect(screen.getByText('AS')).toBeInTheDocument();

    // Menu closed initially
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    // Click to open
    fireEvent.click(menuBtn);
    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(screen.getByText('Alice Smith')).toBeInTheDocument();
    expect(screen.getByText('alice@example.com')).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /orders/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /wishlist/i })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /admin/i })).not.toBeInTheDocument();

    // Click logout
    const logoutBtn = screen.getByRole('menuitem', { name: /logout/i });
    fireEvent.click(logoutBtn);
    expect(mockLogout).toHaveBeenCalledTimes(1);
    expect(screen.getByText('You have been logged out.')).toBeInTheDocument();
  });

  it('shows Admin link in user menu only for ADMIN users', () => {
    AuthContextModule.useAuth.mockReturnValue({
      user: { name: 'Boss Admin', email: 'admin@shopsmart.com', role: 'ADMIN' },
      isAuthenticated: true,
      logout: vi.fn(),
    });

    renderNavbar();
    fireEvent.click(screen.getByRole('button', { name: /user menu/i }));

    expect(screen.getByRole('menuitem', { name: /admin/i })).toBeInTheDocument();
  });

  it('closes user menu on Escape and outside click', () => {
    AuthContextModule.useAuth.mockReturnValue({
      user: { name: 'Alice Smith', role: 'CUSTOMER' },
      isAuthenticated: true,
      logout: vi.fn(),
    });

    renderNavbar();
    const menuBtn = screen.getByRole('button', { name: /user menu/i });

    // Open menu
    fireEvent.click(menuBtn);
    expect(screen.getByRole('menu')).toBeInTheDocument();

    // Press Escape
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    // Open and click outside
    fireEvent.click(menuBtn);
    expect(screen.getByRole('menu')).toBeInTheDocument();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('renders correct cart badges for 5 and 150 items', () => {
    CartContextModule.useCart.mockReturnValue({
      itemCount: 5,
    });
    const { unmount } = renderNavbar();
    expect(screen.getByRole('link', { name: 'Cart, 5 items' })).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();

    unmount();

    CartContextModule.useCart.mockReturnValue({
      itemCount: 150,
    });
    renderNavbar();
    expect(screen.getByRole('link', { name: 'Cart, 150 items' })).toBeInTheDocument();
    expect(screen.getByText('99+')).toBeInTheDocument();
  });

  it('syncs input with URL q parameter and navigates on Enter key', () => {
    renderNavbar(['/products?q=shoes']);

    const searchInputs = screen.getAllByLabelText('Search products');
    const desktopInput = searchInputs[0];
    expect(desktopInput.value).toBe('shoes');

    fireEvent.change(desktopInput, { target: { value: 'laptop' } });
    fireEvent.keyDown(desktopInput, { key: 'Enter' });

    expect(screen.getByTestId('location-path')).toHaveTextContent('/products');
    expect(screen.getByTestId('location-search')).toHaveTextContent('?q=laptop');

    // Empty Enter navigates to /products
    fireEvent.change(desktopInput, { target: { value: '   ' } });
    fireEvent.keyDown(desktopInput, { key: 'Enter' });
    expect(screen.getByTestId('location-path')).toHaveTextContent('/products');
    expect(screen.getByTestId('location-search')).toHaveTextContent('');
  });

  it('debounces search by 400ms before navigating', () => {
    vi.useFakeTimers();
    renderNavbar();

    const searchInputs = screen.getAllByLabelText('Search products');
    const desktopInput = searchInputs[0];

    fireEvent.change(desktopInput, { target: { value: 'headphones' } });

    // Not navigated before 400ms
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.getByTestId('location-search')).toHaveTextContent('');

    // Navigated after 400ms
    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(screen.getByTestId('location-path')).toHaveTextContent('/products');
    expect(screen.getByTestId('location-search')).toHaveTextContent('?q=headphones');

    vi.useRealTimers();
  });

  it('mobile drawer opens and closes with button, with Escape, and on link click', () => {
    renderNavbar();

    const toggleBtn = screen.getByRole('button', { name: /open menu/i });
    expect(screen.queryByRole('dialog', { name: /mobile navigation/i })).not.toBeInTheDocument();

    // Open drawer
    fireEvent.click(toggleBtn);
    expect(screen.getByRole('dialog', { name: /mobile navigation/i })).toBeInTheDocument();

    // Close on Escape
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: /mobile navigation/i })).not.toBeInTheDocument();

    // Open and click link
    fireEvent.click(toggleBtn);
    expect(screen.getByRole('dialog', { name: /mobile navigation/i })).toBeInTheDocument();
    const allProductsLink = screen.getByRole('link', { name: 'All Products' });
    fireEvent.click(allProductsLink);
    expect(screen.queryByRole('dialog', { name: /mobile navigation/i })).not.toBeInTheDocument();
  });
});
