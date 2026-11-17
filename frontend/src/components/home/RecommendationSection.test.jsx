import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import RecommendationSection from './RecommendationSection';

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

describe('RecommendationSection component', () => {
  const sampleItems = [
    {
      id: 101,
      name: 'Noise Cancelling Headphones',
      price: 4999,
      categoryId: 5,
      categoryName: 'Audio',
      reason: 'Trending right now',
    },
    {
      id: 102,
      name: 'Bluetooth Earbuds',
      price: 1999,
      categoryId: 5,
      categoryName: 'Audio',
      reason: 'Highly rated by shoppers',
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders nothing for an empty items list or missing section', () => {
    const { container: c1 } = render(
      <MemoryRouter>
        <RecommendationSection section={{ key: 'TRENDING', title: 'Trending Now', items: [] }} />
      </MemoryRouter>
    );
    expect(c1.firstChild).toBeNull();

    const { container: c2 } = render(
      <MemoryRouter>
        <RecommendationSection section={null} />
      </MemoryRouter>
    );
    expect(c2.firstChild).toBeNull();
  });

  it('renders title, subtitle, and cards with reasons for RECOMMENDED_FOR_YOU (no See all)', () => {
    const section = {
      key: 'RECOMMENDED_FOR_YOU',
      title: 'Recommended for You',
      items: sampleItems,
    };

    render(
      <MemoryRouter>
        <RecommendationSection section={section} />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Recommended for You' })).toBeInTheDocument();
    expect(screen.getByText('Based on what you browse, save and buy')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /see all/i })).not.toBeInTheDocument();

    expect(screen.getByText('Noise Cancelling Headphones')).toBeInTheDocument();
    expect(screen.getByText('Trending right now')).toBeInTheDocument();
    expect(screen.getByText('Bluetooth Earbuds')).toBeInTheDocument();
    expect(screen.getByText('Highly rated by shoppers')).toBeInTheDocument();
  });

  it('renders TRENDING section with correct subtitle and /products?sort=popular See all link', () => {
    const section = {
      key: 'TRENDING',
      title: 'Trending Now',
      items: sampleItems,
    };

    render(
      <MemoryRouter>
        <RecommendationSection section={section} />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Trending Now' })).toBeInTheDocument();
    expect(screen.getByText('What shoppers love right now')).toBeInTheDocument();

    const seeAll = screen.getByRole('link', { name: /see all/i });
    expect(seeAll).toHaveAttribute('href', '/products?sort=popular');
  });

  it('renders NEW_ARRIVALS section with correct subtitle and /products?sort=newest See all link', () => {
    const section = {
      key: 'NEW_ARRIVALS',
      title: 'New Arrivals',
      items: sampleItems,
    };

    render(
      <MemoryRouter>
        <RecommendationSection section={section} />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 2, name: 'New Arrivals' })).toBeInTheDocument();
    expect(screen.getByText('Fresh in the store')).toBeInTheDocument();

    const seeAll = screen.getByRole('link', { name: /see all/i });
    expect(seeAll).toHaveAttribute('href', '/products?sort=newest');
  });

  it('renders BECAUSE_YOU_VIEWED section with subtitle and link using first item categoryId', () => {
    const section = {
      key: 'BECAUSE_YOU_VIEWED',
      title: 'Because you viewed Audio',
      items: sampleItems,
    };

    render(
      <MemoryRouter>
        <RecommendationSection section={section} />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Because you viewed Audio' })).toBeInTheDocument();
    expect(screen.getByText('More like what you have been looking at')).toBeInTheDocument();

    const seeAll = screen.getByRole('link', { name: /see all/i });
    expect(seeAll).toHaveAttribute('href', '/products?categoryId=5');
  });
});
