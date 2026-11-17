import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ProductCard from './ProductCard';
import * as AuthContextModule from '../../context/AuthContext';
import * as CartContextModule from '../../context/CartContext';
import * as WishlistContextModule from '../../context/WishlistContext';
import * as ToastModule from '../../components/ui/Toast';

vi.mock('../../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../../context/CartContext', () => ({
  useCart: vi.fn(),
}));

vi.mock('../../context/WishlistContext', () => ({
  useWishlist: vi.fn(),
}));

vi.mock('../../components/ui/Toast', () => ({
  useToast: vi.fn(),
}));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('ProductCard component', () => {
  const mockProduct = {
    id: 42,
    name: 'Wireless Noise-Canceling Headphones',
    price: 4999,
    originalPrice: 7999,
    stock: 10,
    categoryName: 'Audio',
    ratingAvg: 4.5,
    ratingCount: 128,
    imageUrl: 'https://images.example.com/headphones.jpg',
  };

  const mockCart = {
    addToCart: vi.fn().mockResolvedValue({}),
  };

  const mockWishlist = {
    isWishlisted: vi.fn().mockReturnValue(false),
    toggle: vi.fn().mockResolvedValue(true),
  };

  const mockToast = {
    success: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    AuthContextModule.useAuth.mockReturnValue({ isAuthenticated: true });
    CartContextModule.useCart.mockReturnValue(mockCart);
    WishlistContextModule.useWishlist.mockReturnValue(mockWishlist);
    ToastModule.useToast.mockReturnValue(mockToast);
  });

  function renderCard(product = mockProduct, reason = undefined, eager = false) {
    return render(
      <MemoryRouter>
        <ProductCard product={product} reason={reason} eager={eager} />
      </MemoryRouter>
    );
  }

  it('renders product information: name, category, price, and ratings', () => {
    renderCard();

    expect(screen.getByText('Wireless Noise-Canceling Headphones')).toBeInTheDocument();
    expect(screen.getByText('Audio')).toBeInTheDocument();
    expect(screen.getByText('₹4,999')).toBeInTheDocument();
    expect(screen.getByText('₹7,999')).toBeInTheDocument();
    expect(screen.getByText('(128)')).toBeInTheDocument();
  });

  it('links product image and title to /products/:id', () => {
    renderCard();

    const links = screen.getAllByRole('link', { name: 'Wireless Noise-Canceling Headphones' });
    expect(links.length).toBe(2);
    links.forEach((link) => {
      expect(link).toHaveAttribute('href', '/products/42');
    });
  });

  it('renders "No ratings yet" when ratingCount is 0 or absent', () => {
    renderCard({ ...mockProduct, ratingCount: 0, ratingAvg: 0 });
    expect(screen.getByText('No ratings yet')).toBeInTheDocument();
  });

  it('renders recommendation reason with sparkles icon when reason is provided', () => {
    renderCard({ ...mockProduct, reason: 'Frequently bought together' });
    expect(screen.getByText('Frequently bought together')).toBeInTheDocument();
  });

  it('displays out-of-stock overlay and disabled add-to-cart button when stock is 0', () => {
    renderCard({ ...mockProduct, stock: 0 });

    const outOfStockBadges = screen.getAllByText('Out of stock');
    expect(outOfStockBadges.length).toBeGreaterThan(0);
    const addBtn = screen.getByRole('button', { name: 'Out of stock' });
    expect(addBtn).toBeDisabled();
  });

  it('displays low-stock warning badge when stock is between 1 and 5', () => {
    renderCard({ ...mockProduct, stock: 3 });
    expect(screen.getByText('Only 3 left')).toBeInTheDocument();
  });

  it('toggles wishlist when heart button is clicked by authenticated user', async () => {
    mockWishlist.isWishlisted.mockReturnValue(false);
    renderCard();

    const wishlistBtn = screen.getByRole('button', { name: 'Add to wishlist' });
    expect(wishlistBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(wishlistBtn);

    expect(mockWishlist.toggle).toHaveBeenCalledWith(42);
  });

  it('shows filled heart and correct label when product is in wishlist', () => {
    mockWishlist.isWishlisted.mockReturnValue(true);
    renderCard();

    const wishlistBtn = screen.getByRole('button', { name: 'Remove from wishlist' });
    expect(wishlistBtn).toHaveAttribute('aria-pressed', 'true');
  });

  it('requires authentication for wishlist button when user is a guest', () => {
    AuthContextModule.useAuth.mockReturnValue({ isAuthenticated: false });
    mockWishlist.isWishlisted.mockReturnValue(false);
    renderCard();

    const wishlistBtn = screen.getByRole('button', { name: 'Add to wishlist' });
    fireEvent.click(wishlistBtn);

    expect(mockWishlist.toggle).not.toHaveBeenCalled();
    expect(mockToast.info).toHaveBeenCalledWith('Please log in to save items to your wishlist.');
    expect(mockNavigate).toHaveBeenCalledWith('/login', expect.any(Object));
  });

  it('adds product to cart, shows toast, and handles loading state', async () => {
    let resolveAdd;
    mockCart.addToCart.mockReturnValue(
      new Promise((res) => {
        resolveAdd = res;
      })
    );

    renderCard();

    const addBtn = screen.getByRole('button', { name: 'Add to cart' });
    fireEvent.click(addBtn);

    expect(mockCart.addToCart).toHaveBeenCalledWith(42, 1);
    expect(screen.getByText('Add to cart')).toBeInTheDocument(); // button is in loading state

    resolveAdd({});

    await waitFor(() => {
      expect(mockToast.success).toHaveBeenCalledWith('Added Wireless Noise-Canceling Headphones to cart');
    });
  });

  it('requires authentication for add to cart when user is a guest', () => {
    AuthContextModule.useAuth.mockReturnValue({ isAuthenticated: false });
    renderCard();

    const addBtn = screen.getByRole('button', { name: 'Add to cart' });
    fireEvent.click(addBtn);

    expect(mockCart.addToCart).not.toHaveBeenCalled();
    expect(mockToast.info).toHaveBeenCalledWith('Please log in to add items to your cart.');
    expect(mockNavigate).toHaveBeenCalledWith('/login', expect.any(Object));
  });

  it('falls back to placeholder image if image fails to load', () => {
    renderCard();

    const img = screen.getByAltText('Wireless Noise-Canceling Headphones');
    expect(img).toHaveAttribute('src', 'https://images.example.com/headphones.jpg');

    fireEvent.error(img);

    expect(screen.getByText('No image')).toBeInTheDocument();
  });

  it('renders image with loading="lazy" by default', () => {
    renderCard();
    const img = screen.getByAltText('Wireless Noise-Canceling Headphones');
    expect(img).toHaveAttribute('loading', 'lazy');
  });

  it('renders image with loading="eager" and fetchPriority="high" when eager=true', () => {
    renderCard(mockProduct, undefined, true);
    const img = screen.getByAltText('Wireless Noise-Canceling Headphones');
    expect(img).toHaveAttribute('loading', 'eager');
    expect(img.getAttribute('fetchpriority')).toBe('high');
  });
});
