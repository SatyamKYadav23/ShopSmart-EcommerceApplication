import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import CategoryBar, { _resetCategoryCache } from './CategoryBar';
import * as categoriesApi from '../../api/categories';

vi.mock('../../api/categories', () => ({
  getCategories: vi.fn(),
}));

describe('CategoryBar component', () => {
  beforeEach(() => {
    _resetCategoryCache();
    vi.clearAllMocks();
  });

  it('shows skeleton pills while loading categories', () => {
    // Hang promise to test loading state
    categoriesApi.getCategories.mockReturnValueOnce(new Promise(() => {}));

    const { container } = render(
      <MemoryRouter>
        <CategoryBar />
      </MemoryRouter>
    );

    const skeletons = container.querySelectorAll('.animate-pulse');
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it('renders categories from the API along with "All"', async () => {
    categoriesApi.getCategories.mockResolvedValueOnce([
      { id: 1, name: 'Electronics', slug: 'electronics' },
      { id: 2, name: 'Fashion', slug: 'fashion' },
    ]);

    render(
      <MemoryRouter initialEntries={['/']}>
        <CategoryBar />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'All' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Electronics' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Fashion' })).toBeInTheDocument();
    });
  });

  it('highlights the active category based on URL query param', async () => {
    categoriesApi.getCategories.mockResolvedValueOnce([
      { id: 1, name: 'Electronics', slug: 'electronics' },
      { id: 2, name: 'Fashion', slug: 'fashion' },
    ]);

    render(
      <MemoryRouter initialEntries={['/products?categoryId=2']}>
        <CategoryBar />
      </MemoryRouter>
    );

    await waitFor(() => {
      const fashionLink = screen.getByRole('link', { name: 'Fashion' });
      expect(fashionLink).toHaveClass('bg-indigo-600');
      const electronicsLink = screen.getByRole('link', { name: 'Electronics' });
      expect(electronicsLink).not.toHaveClass('bg-indigo-600');
      const allLink = screen.getByRole('link', { name: 'All' });
      expect(allLink).not.toHaveClass('bg-indigo-600');
    });
  });

  it('highlights "All" when on /products with no categoryId', async () => {
    categoriesApi.getCategories.mockResolvedValueOnce([
      { id: 1, name: 'Electronics', slug: 'electronics' },
    ]);

    render(
      <MemoryRouter initialEntries={['/products']}>
        <CategoryBar />
      </MemoryRouter>
    );

    await waitFor(() => {
      const allLink = screen.getByRole('link', { name: 'All' });
      expect(allLink).toHaveClass('bg-indigo-600');
    });
  });

  it('hides itself (renders nothing) when the request fails', async () => {
    categoriesApi.getCategories.mockRejectedValueOnce(new Error('Failed to load'));

    const { container } = render(
      <MemoryRouter>
        <CategoryBar />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(container.firstChild).toBeNull();
    });
  });
});
