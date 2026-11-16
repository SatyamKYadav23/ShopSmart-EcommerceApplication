import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Wishlist from './Wishlist';
import * as WishlistApi from '../api/wishlist';
import * as WishlistContextModule from '../context/WishlistContext';

vi.mock('../api/wishlist', () => ({
  getWishlist: vi.fn(),
  getWishlistIds: vi.fn(),
  addToWishlist: vi.fn(),
  removeFromWishlist: vi.fn(),
}));

vi.mock('../context/WishlistContext', () => ({
  useWishlist: vi.fn(),
}));

vi.mock('../context/CartContext', () => ({
  useCart: () => ({ addToCart: vi.fn(), loading: false }),
}));

vi.mock('../components/ui/Toast', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ isAuthenticated: true, user: { name: 'Alice' } }),
}));

describe('Wishlist page', () => {
  const mockProducts = [
    {
      id: 1,
      name: 'Wireless Mechanical Keyboard',
      price: 2999,
      brand: 'Keychron',
      category: 'Electronics',
      stock: 5,
      imageUrl: 'https://images.example.com/keyboard.jpg',
      ratingAvg: 4.5,
      ratingCount: 12,
    },
    {
      id: 2,
      name: 'Ergonomic Vertical Mouse',
      price: 1299,
      brand: 'Logitech',
      category: 'Electronics',
      stock: 8,
      imageUrl: 'https://images.example.com/mouse.jpg',
      ratingAvg: 4.2,
      ratingCount: 8,
    },
  ];

  let mockToggle;
  let activeIds;

  beforeEach(() => {
    vi.clearAllMocks();

    activeIds = new Set([1, 2]);
    mockToggle = vi.fn().mockImplementation((id) => {
      activeIds.delete(id);
    });

    WishlistContextModule.useWishlist.mockReturnValue({
      wishlistIds: activeIds,
      isWishlisted: (id) => activeIds.has(id),
      toggle: mockToggle,
    });
  });

  const renderComponent = () => {
    return render(
      <MemoryRouter initialEntries={['/wishlist']}>
        <Routes>
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/products" element={<div>Products Page</div>} />
          <Route path="/products/:id" element={<div>Product Detail</div>} />
        </Routes>
      </MemoryRouter>
    );
  };

  it('renders a card per product with heading and count', async () => {
    WishlistApi.getWishlist.mockResolvedValueOnce(mockProducts);

    renderComponent();

    await waitFor(() => {
      expect(screen.getByText('Wireless Mechanical Keyboard')).toBeInTheDocument();
    });

    expect(screen.getByText('Ergonomic Vertical Mouse')).toBeInTheDocument();
    expect(screen.getByText('2 items')).toBeInTheDocument();
  });

  it('un-hearting a card removes it from the list immediately', async () => {
    WishlistApi.getWishlist.mockResolvedValueOnce(mockProducts);

    const { rerender } = renderComponent();

    await waitFor(() => {
      expect(screen.getByText('Wireless Mechanical Keyboard')).toBeInTheDocument();
    });

    // Un-heart product 1
    const unheartButtons = screen.getAllByRole('button', { name: /remove from wishlist/i });
    fireEvent.click(unheartButtons[0]);

    expect(mockToggle).toHaveBeenCalledWith(1);

    // Mock hook returning updated wishlistIds (product 1 removed)
    WishlistContextModule.useWishlist.mockReturnValue({
      wishlistIds: activeIds,
      isWishlisted: (id) => activeIds.has(id),
      toggle: mockToggle,
    });

    rerender(
      <MemoryRouter initialEntries={['/wishlist']}>
        <Routes>
          <Route path="/wishlist" element={<Wishlist />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.queryByText('Wireless Mechanical Keyboard')).not.toBeInTheDocument();
    expect(screen.getByText('Ergonomic Vertical Mouse')).toBeInTheDocument();
    expect(screen.getByText('1 item')).toBeInTheDocument();
  });

  it('renders empty state with heart icon and Browse products button when wishlist is empty', async () => {
    WishlistApi.getWishlist.mockResolvedValueOnce([]);

    renderComponent();

    await waitFor(() => {
      expect(screen.getByText('Your wishlist is empty')).toBeInTheDocument();
    });

    const browseBtn = screen.getByRole('button', { name: /Browse products/i });
    expect(browseBtn).toHaveAttribute('href', '/products');
  });

  it('renders error state with Retry button on failure', async () => {
    WishlistApi.getWishlist.mockRejectedValueOnce(new Error('Network error'));

    renderComponent();

    await waitFor(() => {
      expect(screen.getByText('Unable to load data')).toBeInTheDocument();
    });

    const retryBtn = screen.getByRole('button', { name: /Retry/i });
    expect(retryBtn).toBeInTheDocument();

    WishlistApi.getWishlist.mockResolvedValueOnce(mockProducts);
    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(screen.getByText('Wireless Mechanical Keyboard')).toBeInTheDocument();
    });
  });

  it('renders skeleton grid while loading', () => {
    WishlistApi.getWishlist.mockReturnValueOnce(new Promise(() => {}));

    renderComponent();

    const busyContainer = document.querySelector('[aria-busy="true"]');
    expect(busyContainer).toBeInTheDocument();
  });
});
