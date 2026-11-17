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

  it('renders exactly all items in a responsive 2 / 3 / 4 column grid without scroll buttons or scroller region', () => {
    function makeItems(count) {
      return Array.from({ length: count }).map((_, i) => ({
        id: i + 1,
        name: `Product ${i + 1}`,
        price: (i + 1) * 100,
        categoryId: 1,
        imageUrl: `https://example.com/p${i + 1}.jpg`,
      }));
    }

    // 1. With 12 items
    const { rerender } = render(
      <MemoryRouter>
        <RecommendationSection
          section={{ key: 'TRENDING', title: 'Trending Now', items: makeItems(12) }}
        />
      </MemoryRouter>
    );

    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(12);
    // The section itself is a landmark section labelled by its heading, but there is no inner scroll region
    const sectionEl = screen.getByRole('heading', { level: 2, name: 'Trending Now' }).closest('section');
    expect(sectionEl.querySelector('[role="region"]')).toBeNull();
    expect(sectionEl.querySelector('.overflow-x-auto')).toBeNull();
    expect(screen.queryByRole('button', { name: /scroll.*left/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /scroll.*right/i })).toBeNull();

    // Check grid column classes
    const gridEl = sectionEl.querySelector('.grid');
    expect(gridEl).toHaveClass('grid-cols-2');
    expect(gridEl).toHaveClass('md:grid-cols-3');
    expect(gridEl).toHaveClass('lg:grid-cols-4');

    // 2. With 8 items
    rerender(
      <MemoryRouter>
        <RecommendationSection
          section={{ key: 'BECAUSE_YOU_VIEWED', title: 'Because you viewed Audio', items: makeItems(8) }}
        />
      </MemoryRouter>
    );
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(8);

    // 3. With 3 items
    rerender(
      <MemoryRouter>
        <RecommendationSection
          section={{ key: 'NEW_ARRIVALS', title: 'New Arrivals', items: makeItems(3) }}
        />
      </MemoryRouter>
    );
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(3);
  });
});
