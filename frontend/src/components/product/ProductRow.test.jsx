import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ProductRow from './ProductRow';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ isAuthenticated: true }),
}));

vi.mock('../../context/CartContext', () => ({
  useCart: () => ({ addToCart: vi.fn(), cart: { items: [] } }),
}));

vi.mock('../../context/WishlistContext', () => ({
  useWishlist: () => ({ isWishlisted: () => false, toggle: vi.fn() }),
}));

vi.mock('../../components/ui/Toast', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));

describe('ProductRow component', () => {
  const mockProducts = [
    {
      id: 1,
      name: 'Wireless Mouse',
      price: 999,
      stock: 12,
      categoryName: 'Electronics',
      reason: 'Frequently bought together',
    },
    {
      id: 2,
      name: 'Mechanical Keyboard',
      price: 2499,
      stock: 5,
      categoryName: 'Electronics',
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders nothing when not loading and the products list is empty', () => {
    const { container } = render(
      <MemoryRouter>
        <ProductRow title="Similar Products" products={[]} loading={false} />
      </MemoryRouter>
    );

    expect(container.firstChild).toBeNull();
  });

  it('shows skeleton cards while loading', () => {
    render(
      <MemoryRouter>
        <ProductRow title="Recommended" products={[]} loading={true} />
      </MemoryRouter>
    );

    expect(screen.getByText('Recommended')).toBeInTheDocument();
    const skeletons = document.querySelectorAll('.animate-pulse');
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it('renders product items and displays the reason tag if present', () => {
    render(
      <MemoryRouter>
        <ProductRow
          title="You might also like"
          products={mockProducts}
          loading={false}
          seeAllTo="/products"
        />
      </MemoryRouter>
    );

    expect(screen.getByText('You might also like')).toBeInTheDocument();
    expect(screen.getByText('Wireless Mouse')).toBeInTheDocument();
    expect(screen.getByText('Mechanical Keyboard')).toBeInTheDocument();
    expect(screen.getByText('Frequently bought together')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /see all/i })).toHaveAttribute(
      'href',
      '/products'
    );
  });

  it('scroll arrows are rendered and can be clicked to scroll', () => {
    render(
      <MemoryRouter>
        <ProductRow
          title="Trending Now"
          products={mockProducts}
          loading={false}
        />
      </MemoryRouter>
    );

    const prevBtn = screen.getByRole('button', { name: 'Previous products' });
    const nextBtn = screen.getByRole('button', { name: 'Next products' });

    expect(prevBtn).toBeInTheDocument();
    expect(nextBtn).toBeInTheDocument();

    const container = prevBtn
      .closest('section')
      .querySelector('.overflow-x-auto');
    const scrollBySpy = vi.fn();
    container.scrollBy = scrollBySpy;

    // Simulate container having scrollable width
    Object.defineProperty(container, 'scrollWidth', { value: 1000, configurable: true });
    Object.defineProperty(container, 'clientWidth', { value: 300, configurable: true });
    Object.defineProperty(container, 'scrollLeft', { value: 0, configurable: true, writable: true });

    act(() => {
      fireEvent.scroll(container);
    });

    expect(nextBtn).toBeEnabled();
    fireEvent.click(nextBtn);
    expect(scrollBySpy).toHaveBeenCalled();
  });
});
