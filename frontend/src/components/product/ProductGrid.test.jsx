import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import ProductGrid from './ProductGrid';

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

describe('ProductGrid component', () => {
  const mockProducts = [
    { id: 1, name: 'Item 1', price: 100, imageUrl: 'https://example.com/1.jpg' },
    { id: 2, name: 'Item 2', price: 200, imageUrl: 'https://example.com/2.jpg' },
    { id: 3, name: 'Item 3', price: 300, imageUrl: 'https://example.com/3.jpg' },
    { id: 4, name: 'Item 4', price: 400, imageUrl: 'https://example.com/4.jpg' },
    { id: 5, name: 'Item 5', price: 500, imageUrl: 'https://example.com/5.jpg' },
    { id: 6, name: 'Item 6', price: 600, imageUrl: 'https://example.com/6.jpg' },
  ];

  it('default behaviour has standard product list column classes and all lazy images', () => {
    const { container } = render(
      <MemoryRouter>
        <ProductGrid products={mockProducts} />
      </MemoryRouter>
    );

    const grid = container.firstChild;
    expect(grid).toHaveClass('grid');
    expect(grid).toHaveClass('grid-cols-2');
    expect(grid).toHaveClass('md:grid-cols-3');
    expect(grid).toHaveClass('xl:grid-cols-4');
    expect(grid).not.toHaveClass('lg:grid-cols-4');

    const images = screen.getAllByRole('img');
    expect(images).toHaveLength(6);
    images.forEach((img) => {
      expect(img).toHaveAttribute('loading', 'lazy');
      expect(img.getAttribute('fetchpriority')).toBeNull();
    });
  });

  it('eagerFirstCount makes only the first N images eager with fetchPriority high and the rest lazy', () => {
    render(
      <MemoryRouter>
        <ProductGrid products={mockProducts} eagerFirstCount={3} />
      </MemoryRouter>
    );

    const images = screen.getAllByRole('img');
    expect(images).toHaveLength(6);

    // First 3 should be eager with fetchpriority="high"
    for (let i = 0; i < 3; i++) {
      expect(images[i]).toHaveAttribute('loading', 'eager');
      expect(images[i].getAttribute('fetchpriority')).toBe('high');
    }

    // Remaining should be lazy
    for (let i = 3; i < 6; i++) {
      expect(images[i]).toHaveAttribute('loading', 'lazy');
      expect(images[i].getAttribute('fetchpriority')).toBeNull();
    }
  });

  it('columns={4} applies responsive 2 / 3 / 4 column classes for home page', () => {
    const { container } = render(
      <MemoryRouter>
        <ProductGrid products={mockProducts} columns={4} />
      </MemoryRouter>
    );

    const grid = container.firstChild;
    expect(grid).toHaveClass('grid-cols-2');
    expect(grid).toHaveClass('md:grid-cols-3');
    expect(grid).toHaveClass('lg:grid-cols-4');
  });

  it('renders specified number of skeletons when loading is true', () => {
    render(
      <MemoryRouter>
        <ProductGrid loading={true} skeletonCount={8} columns={4} />
      </MemoryRouter>
    );

    const loadingRegion = screen.getByLabelText('Loading products');
    expect(loadingRegion).toHaveAttribute('aria-busy', 'true');
    expect(loadingRegion).toHaveClass('lg:grid-cols-4');

    const skeletons = loadingRegion.querySelectorAll('.animate-pulse');
    expect(skeletons.length).toBeGreaterThan(0);
  });
});
