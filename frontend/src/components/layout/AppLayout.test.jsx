import React from 'react';
import { render, screen, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route, Link } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import AppLayout from './AppLayout';
import ScrollToTop from './ScrollToTop';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import * as AuthContextModule from '../../context/AuthContext';
import * as CartContextModule from '../../context/CartContext';
import { ToastProvider } from '../ui/Toast';

vi.mock('../../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../../context/CartContext', () => ({
  useCart: vi.fn(),
}));

vi.mock('../../api/categories', () => ({
  getCategories: vi.fn().mockResolvedValue([]),
}));

function TitleTestComponent({ title }) {
  useDocumentTitle(title);
  return <div>Title Tester</div>;
}

describe('AppLayout, ScrollToTop, and useDocumentTitle', () => {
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

  it('AppLayout contains the skip to main content link and the main landmark', async () => {
    render(
      <ToastProvider>
        <MemoryRouter>
          <AppLayout />
        </MemoryRouter>
      </ToastProvider>
    );

    const skipLink = screen.getByRole('link', { name: /skip to main content/i });
    expect(skipLink).toBeInTheDocument();
    expect(skipLink).toHaveAttribute('href', '#main-content');

    const mainLandmark = screen.getByRole('main');
    expect(mainLandmark).toBeInTheDocument();
    expect(mainLandmark).toHaveAttribute('id', 'main-content');

    // Wait for async CategoryBar/Footer fetches to finish cleanly
    await screen.findByRole('navigation', { name: /product categories/i });
  });

  it('ScrollToTop calls window.scrollTo(0, 0) on pathname navigation', () => {
    const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});

    render(
      <MemoryRouter initialEntries={['/']}>
        <ScrollToTop />
        <Link to="/products">Go to Products</Link>
        <Routes>
          <Route path="/" element={<div>Home</div>} />
          <Route path="/products" element={<div>Products</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(scrollToSpy).toHaveBeenCalledWith(0, 0);

    act(() => {
      screen.getByText('Go to Products').click();
    });

    expect(scrollToSpy).toHaveBeenCalledTimes(2);
    scrollToSpy.mockRestore();
  });

  it('useDocumentTitle sets document.title to "{title} - ShopSmart"', () => {
    render(<TitleTestComponent title="Shopping Bag" />);
    expect(document.title).toBe('Shopping Bag - ShopSmart');

    render(<TitleTestComponent title="" />);
    expect(document.title).toBe('ShopSmart');
  });
});
