import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import CategoryTiles from './CategoryTiles';
import * as useCategoriesModule from '../../hooks/useCategories';

vi.mock('../../hooks/useCategories', () => ({
  default: vi.fn(),
}));

describe('CategoryTiles component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders a tile per category with product count and the right link', () => {
    const mockCategories = [
      { id: 1, name: 'Electronics', slug: 'electronics', productCount: 24 },
      { id: 2, name: 'Fashion', slug: 'fashion', productCount: 50 },
    ];
    useCategoriesModule.default.mockReturnValue({
      categories: mockCategories,
      loading: false,
      error: null,
    });

    render(
      <MemoryRouter>
        <CategoryTiles />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Shop by category' })).toBeInTheDocument();
    expect(screen.getByText('Electronics')).toBeInTheDocument();
    expect(screen.getByText('24 products')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Electronics/i })).toHaveAttribute(
      'href',
      '/products?categoryId=1'
    );

    expect(screen.getByText('Fashion')).toBeInTheDocument();
    expect(screen.getByText('50 products')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Fashion/i })).toHaveAttribute(
      'href',
      '/products?categoryId=2'
    );
  });

  it('uses fallback icon for an unknown slug', () => {
    const mockCategories = [
      { id: 9, name: 'Miscellaneous', slug: 'unknown-slug', productCount: 5 },
    ];
    useCategoriesModule.default.mockReturnValue({
      categories: mockCategories,
      loading: false,
      error: null,
    });

    render(
      <MemoryRouter>
        <CategoryTiles />
      </MemoryRouter>
    );

    expect(screen.getByText('Miscellaneous')).toBeInTheDocument();
    expect(screen.getByText('5 products')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Miscellaneous/i })).toHaveAttribute(
      'href',
      '/products?categoryId=9'
    );
  });

  it('renders skeleton tiles while loading', () => {
    useCategoriesModule.default.mockReturnValue({
      categories: [],
      loading: true,
      error: null,
    });

    render(
      <MemoryRouter>
        <CategoryTiles />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Shop by category' })).toBeInTheDocument();
    expect(screen.getByTestId('category-tiles-loading')).toBeInTheDocument();
  });

  it('renders nothing when categories fail to load', () => {
    useCategoriesModule.default.mockReturnValue({
      categories: [],
      loading: false,
      error: new Error('Failed to load'),
    });

    const { container } = render(
      <MemoryRouter>
        <CategoryTiles />
      </MemoryRouter>
    );

    expect(container.firstChild).toBeNull();
  });
});
