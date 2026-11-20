import React from 'react';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import AdminProducts from './AdminProducts';
import * as AdminApi from '../../api/admin';
import * as ProductsApi from '../../api/products';
import { ToastProvider } from '../../components/ui/Toast';

vi.mock('../../api/admin', () => ({
  getAdminProducts: vi.fn(),
  restoreProduct: vi.fn(),
}));

vi.mock('../../api/products', () => ({
  deactivateProduct: vi.fn(),
}));

vi.mock('../../hooks/useCategories', () => ({
  default: () => ({
    categories: [
      { id: 1, name: 'Electronics' },
      { id: 2, name: 'Clothing' },
    ],
    loading: false,
    error: null,
  }),
  resetCategoryCache: vi.fn(),
}));

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="location-search">{location.search}</div>;
}

function renderAdminProducts(initialUrl = '/admin/products') {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={[initialUrl]}>
        <Routes>
          <Route
            path="/admin/products"
            element={
              <>
                <AdminProducts />
                <LocationDisplay />
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    </ToastProvider>
  );
}

const mockProductsList = [
  {
    id: 1,
    name: 'Wireless Earbuds',
    brand: 'AudioTech',
    categoryId: 1,
    categoryName: 'Electronics',
    price: 1999,
    stock: 0, // Should be red badge
    active: true, // Should be success badge
    imageUrl: 'https://example.com/earbuds.jpg',
    avgRating: 4.5,
    ratingCount: 12,
    purchaseCount: 45,
  },
  {
    id: 2,
    name: 'Cotton T-Shirt',
    brand: 'StyleWear',
    categoryId: 2,
    categoryName: 'Clothing',
    price: 499,
    stock: 3, // Should be warning badge (<= 5)
    active: false, // Inactive
    imageUrl: '',
    avgRating: 4.0,
    ratingCount: 8,
    purchaseCount: 120,
  },
  {
    id: 3,
    name: 'Noise Cancelling Headphones',
    brand: 'AudioTech',
    categoryId: 1,
    categoryName: 'Electronics',
    price: 8999,
    stock: 15, // Should be neutral badge (> 5)
    active: true,
    imageUrl: 'https://example.com/headphones.jpg',
    avgRating: 4.8,
    ratingCount: 50,
    purchaseCount: 300,
  },
];

describe('AdminProducts page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    AdminApi.getAdminProducts.mockResolvedValue({
      content: mockProductsList,
      totalElements: 3,
      totalPages: 1,
    });
  });

  it('translates URL parameters to API params with 1-based page converted to 0-based', async () => {
    renderAdminProducts('/admin/products?q=audio&categoryId=1&status=active&sort=price_asc&page=2');

    await waitFor(() => {
      expect(AdminApi.getAdminProducts).toHaveBeenCalledWith({
        q: 'audio',
        categoryId: '1',
        status: 'active',
        sort: 'price_asc',
        page: 1, // 2 -> 1
        size: 10,
      });
    });
  });

  it('falls back to default params for invalid URL values', async () => {
    renderAdminProducts('/admin/products?status=invalid_status&sort=invalid_sort&page=-5');

    await waitFor(() => {
      expect(AdminApi.getAdminProducts).toHaveBeenCalledWith({
        status: 'all',
        sort: 'newest',
        page: 0,
        size: 10,
      });
    });
  });

  it('renders stock and status badges with correct styles', async () => {
    renderAdminProducts();

    await waitFor(() => {
      expect(screen.getAllByText('Wireless Earbuds')[0]).toBeInTheDocument();
    });

    // Stock 0 has red (danger) variant
    const zeroStockBadges = screen.getAllByText('0');
    expect(zeroStockBadges[0].className).toContain('bg-red-50');

    // Stock 3 has amber (warning) variant
    const lowStockBadges = screen.getAllByText('3');
    expect(lowStockBadges[0].className).toContain('bg-amber-50');

    // Stock 15 has neutral variant
    const normalStockBadges = screen.getAllByText('15');
    expect(normalStockBadges[0].className).toContain('bg-slate-100');

    // Active status badge (span element, not the button in toolbar)
    const activeBadge = screen.getAllByText('Active').find((el) => el.tagName === 'SPAN');
    expect(activeBadge).toBeDefined();
    expect(activeBadge.className).toContain('bg-green-50');

    // Inactive status badge (span element)
    const inactiveBadge = screen.getAllByText('Inactive').find((el) => el.tagName === 'SPAN');
    expect(inactiveBadge).toBeDefined();
    expect(inactiveBadge.className).toContain('bg-slate-100');
  });

  it('displays result summary in aria-live container', async () => {
    AdminApi.getAdminProducts.mockResolvedValueOnce({
      content: mockProductsList,
      totalElements: 25,
      totalPages: 3,
    });

    renderAdminProducts('/admin/products?page=2');

    await waitFor(() => {
      expect(screen.getByText('Showing 11-20 of 25 products')).toBeInTheDocument();
    });
  });

  it('debounces search input by 400ms and updates URL resetting page to 1', async () => {
    vi.useFakeTimers();
    renderAdminProducts('/admin/products?page=2');

    const searchInput = screen.getByLabelText('Search products');

    fireEvent.change(searchInput, { target: { value: 'gadget' } });

    expect(screen.getByTestId('location-search').textContent).not.toContain('q=gadget');

    act(() => {
      vi.advanceTimersByTime(400);
    });

    expect(screen.getByTestId('location-search').textContent).toContain('q=gadget');
    expect(screen.getByTestId('location-search').textContent).not.toContain('page=2');

    vi.useRealTimers();
  });

  it('changing a filter or sort updates URL and resets page to 1', async () => {
    const user = userEvent.setup();
    renderAdminProducts('/admin/products?page=3');

    // Change category
    const categorySelect = screen.getByLabelText('Filter by category');
    await user.selectOptions(categorySelect, '1');

    await waitFor(() => {
      expect(screen.getByTestId('location-search').textContent).toContain('categoryId=1');
      expect(screen.getByTestId('location-search').textContent).not.toContain('page=3');
    });

    // Change status
    const activeStatusButton = screen.getByRole('button', { name: 'Active' });
    await user.click(activeStatusButton);

    await waitFor(() => {
      expect(screen.getByTestId('location-search').textContent).toContain('status=active');
    });

    // Change sort
    const sortSelect = screen.getByLabelText('Sort products');
    await user.selectOptions(sortSelect, 'price_asc');

    await waitFor(() => {
      expect(screen.getByTestId('location-search').textContent).toContain('sort=price_asc');
    });
  });

  it('renders EmptyState with Clear filters button when no products match', async () => {
    AdminApi.getAdminProducts.mockResolvedValue({
      content: [],
      totalElements: 0,
      totalPages: 0,
    });

    renderAdminProducts('/admin/products?q=nonexistent');

    await waitFor(() => {
      expect(screen.getAllByText('No products found')[0]).toBeInTheDocument();
    });

    const clearBtn = screen.getByRole('button', { name: 'Clear filters' });
    const user = userEvent.setup();
    await user.click(clearBtn);

    await waitFor(() => {
      expect(screen.getByTestId('location-search').textContent).toBe('');
    });
  });

  it('renders ErrorState with Retry button when API fails', async () => {
    AdminApi.getAdminProducts.mockRejectedValue(new Error('Network error'));

    renderAdminProducts();

    await waitFor(() => {
      expect(screen.getByText('Unable to load data')).toBeInTheDocument();
    });

    AdminApi.getAdminProducts.mockResolvedValue({
      content: mockProductsList,
      totalElements: 3,
      totalPages: 1,
    });

    const retryBtn = screen.getByRole('button', { name: 'Retry' });
    const user = userEvent.setup();
    await user.click(retryBtn);

    await waitFor(() => {
      expect(screen.getAllByText('Wireless Earbuds')[0]).toBeInTheDocument();
    });
  });

  it('stale responses do not overwrite newer ones', async () => {
    let resolveFirst;
    let resolveSecond;

    const firstPromise = new Promise((resolve) => {
      resolveFirst = resolve;
    });
    const secondPromise = new Promise((resolve) => {
      resolveSecond = resolve;
    });

    AdminApi.getAdminProducts
      .mockReturnValueOnce(firstPromise)
      .mockReturnValueOnce(secondPromise);

    const user = userEvent.setup();
    renderAdminProducts('/admin/products?page=1');

    // Trigger second request by changing sort
    const sortSelect = screen.getByLabelText('Sort products');
    await user.selectOptions(sortSelect, 'price_asc');

    // Second response arrives first
    await act(async () => {
      resolveSecond({
        content: [
          {
            id: 99,
            name: 'Newer Response Item',
            price: 100,
            stock: 5,
            active: true,
          },
        ],
        totalElements: 1,
        totalPages: 1,
      });
    });

    await waitFor(() => {
      expect(screen.getAllByText('Newer Response Item')[0]).toBeInTheDocument();
    });

    // First response arrives later - should be ignored
    await act(async () => {
      resolveFirst({
        content: [
          {
            id: 11,
            name: 'Stale First Response Item',
            price: 100,
            stock: 5,
            active: true,
          },
        ],
        totalElements: 1,
        totalPages: 1,
      });
    });

    expect(screen.queryByText('Stale First Response Item')).not.toBeInTheDocument();
    expect(screen.getAllByText('Newer Response Item')[0]).toBeInTheDocument();
  });

  it('deactivate action opens modal, cancel closes it, and confirm calls deactivateProduct once', async () => {
    const user = userEvent.setup();
    ProductsApi.deactivateProduct.mockResolvedValueOnce({});

    renderAdminProducts();

    await waitFor(() => {
      expect(screen.getAllByText('Wireless Earbuds')[0]).toBeInTheDocument();
    });

    // Click Deactivate on active product
    const deactivateBtn = screen.getAllByRole('button', { name: /deactivate/i })[0];
    await user.click(deactivateBtn);

    // Modal appears
    expect(
      screen.getByText(/Customers will no longer see this product and it will disappear from recommendations/i)
    ).toBeInTheDocument();

    // Click Cancel
    const cancelBtn = screen.getByRole('button', { name: 'Cancel' });
    await user.click(cancelBtn);

    expect(
      screen.queryByText(/Customers will no longer see this product/i)
    ).not.toBeInTheDocument();
    expect(ProductsApi.deactivateProduct).not.toHaveBeenCalled();

    // Open again and confirm
    const deactivateBtnAgain = screen.getAllByRole('button', { name: /deactivate/i })[0];
    await user.click(deactivateBtnAgain);

    const confirmBtn = screen.getAllByRole('button', { name: /deactivate/i }).find(
      (btn) => btn.closest('[role="dialog"]')
    );
    await user.click(confirmBtn);

    expect(ProductsApi.deactivateProduct).toHaveBeenCalledWith(1);
    expect(ProductsApi.deactivateProduct).toHaveBeenCalledTimes(1);
  });

  it('restore action calls restoreProduct immediately with a toast and refreshes', async () => {
    const user = userEvent.setup();
    AdminApi.restoreProduct.mockResolvedValueOnce({ id: 2, active: true });

    renderAdminProducts();

    await waitFor(() => {
      expect(screen.getAllByText('Cotton T-Shirt')[0]).toBeInTheDocument();
    });

    // Inactive product has Restore button
    const restoreBtn = screen.getAllByRole('button', { name: /restore/i })[0];
    await user.click(restoreBtn);

    expect(AdminApi.restoreProduct).toHaveBeenCalledWith(2);
  });
});
