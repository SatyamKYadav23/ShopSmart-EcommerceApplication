import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Products from './Products';
import * as productsApi from '../api/products';
import * as useCategoriesModule from '../hooks/useCategories';
import * as AuthContextModule from '../context/AuthContext';
import * as CartContextModule from '../context/CartContext';
import * as WishlistContextModule from '../context/WishlistContext';
import * as ToastModule from '../components/ui/Toast';

vi.mock('../api/products', () => ({
  getProducts: vi.fn(),
  getBrands: vi.fn(),
}));

vi.mock('../hooks/useCategories', () => ({
  default: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../context/CartContext', () => ({
  useCart: vi.fn(),
}));

vi.mock('../context/WishlistContext', () => ({
  useWishlist: vi.fn(),
}));

vi.mock('../components/ui/Toast', () => ({
  useToast: vi.fn(),
}));

// Helper component to inspect location search in tests
function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="location-search">{location.search}</div>;
}

describe('Products page component', () => {
  const mockCategories = [
    { id: 1, name: 'Electronics', slug: 'electronics' },
    { id: 2, name: 'Books', slug: 'books' },
  ];

  const mockProductList = [
    {
      id: 101,
      name: 'Noise Canceling Headphones',
      price: 2999,
      originalPrice: 4999,
      stock: 15,
      categoryName: 'Electronics',
      ratingAvg: 4.8,
      ratingCount: 50,
      imageUrl: 'https://images.example.com/headphones.jpg',
    },
    {
      id: 102,
      name: 'Mechanical Keyboard',
      price: 3499,
      stock: 3,
      categoryName: 'Electronics',
      ratingAvg: 4.5,
      ratingCount: 20,
      imageUrl: 'https://images.example.com/keyboard.jpg',
    },
  ];

  const mockPagedData = {
    content: mockProductList,
    page: 0,
    size: 12,
    totalElements: 2,
    totalPages: 1,
    last: true,
  };

  beforeEach(() => {
    vi.clearAllMocks();

    // Mock window.scrollTo
    window.scrollTo = vi.fn();

    useCategoriesModule.default.mockReturnValue({
      categories: mockCategories,
      loading: false,
    });
    productsApi.getBrands.mockResolvedValue(['Sony', 'Bose', 'Keychron']);
    productsApi.getProducts.mockResolvedValue(mockPagedData);

    AuthContextModule.useAuth.mockReturnValue({ isAuthenticated: true });
    CartContextModule.useCart.mockReturnValue({ addToCart: vi.fn() });
    WishlistContextModule.useWishlist.mockReturnValue({
      isWishlisted: vi.fn().mockReturnValue(false),
      toggle: vi.fn(),
    });
    ToastModule.useToast.mockReturnValue({
      success: vi.fn(),
      info: vi.fn(),
      error: vi.fn(),
    });
  });

  function renderProducts(initialEntries = ['/products']) {
    return render(
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route
            path="/products"
            element={
              <>
                <Products />
                <LocationDisplay />
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    );
  }

  it('fetches products on load with default params and renders product cards', async () => {
    renderProducts();

    await waitFor(() => {
      expect(productsApi.getProducts).toHaveBeenCalledWith({
        q: undefined,
        categoryId: undefined,
        brand: undefined,
        minPrice: undefined,
        maxPrice: undefined,
        minRating: undefined,
        sort: 'newest',
        page: 0,
        size: 12,
      });
      expect(screen.getByText('Noise Canceling Headphones')).toBeInTheDocument();
      expect(screen.getByText('Mechanical Keyboard')).toBeInTheDocument();
      expect(screen.getByText('Showing 1-2 of 2 results')).toBeInTheDocument();
    });
  });

  it('reads URL search parameters and maps them to API call and heading', async () => {
    renderProducts([
      '/products?q=wireless&categoryId=1&brand=Sony&minPrice=1000&maxPrice=5000&minRating=4&sort=price_asc&page=2',
    ]);

    await waitFor(() => {
      expect(productsApi.getProducts).toHaveBeenCalledWith({
        q: 'wireless',
        categoryId: '1',
        brand: 'Sony',
        minPrice: '1000',
        maxPrice: '5000',
        minRating: '4',
        sort: 'price_asc',
        page: 1, // 0-based page for page=2
        size: 12,
      });
      // Heading should match category name 'Electronics'
      expect(screen.getByRole('heading', { level: 1, name: 'Electronics' })).toBeInTheDocument();
    });
  });

  it('falls back to default sort and page 1 for invalid URL params', async () => {
    renderProducts(['/products?sort=invalid_sort&page=-5']);

    await waitFor(() => {
      expect(productsApi.getProducts).toHaveBeenCalledWith(
        expect.objectContaining({
          sort: 'newest',
          page: 0,
        })
      );
    });
  });

  it('updates URL and resets page to 1 when sort dropdown is changed', async () => {
    renderProducts(['/products?page=3']);

    await waitFor(() => {
      expect(screen.getByLabelText('Sort products by')).toBeInTheDocument();
    });

    const sortSelect = screen.getByLabelText('Sort products by');
    fireEvent.change(sortSelect, { target: { value: 'price_asc' } });

    await waitFor(() => {
      const search = screen.getByTestId('location-search').textContent;
      expect(search).toContain('sort=price_asc');
      expect(search).not.toContain('page=');
    });
  });

  it('handles empty state and clears filters when "Clear all filters" is clicked', async () => {
    productsApi.getProducts.mockResolvedValueOnce({
      content: [],
      page: 0,
      size: 12,
      totalElements: 0,
      totalPages: 0,
      last: true,
    });

    renderProducts(['/products?categoryId=1&brand=Sony']);

    await waitFor(() => {
      expect(screen.getByText('No products found')).toBeInTheDocument();
      expect(screen.getByText('Showing 0 results')).toBeInTheDocument();
    });

    const clearBtns = screen.getAllByRole('button', { name: 'Clear all filters' });
    fireEvent.click(clearBtns[0]);

    await waitFor(() => {
      const search = screen.getByTestId('location-search').textContent;
      expect(search).toBe('');
    });
  });

  it('displays error state with retry button when API fails', async () => {
    productsApi.getProducts.mockRejectedValueOnce({
      response: { data: { message: 'Custom server error' } },
    });

    renderProducts();

    await waitFor(() => {
      expect(screen.getByText('Custom server error')).toBeInTheDocument();
      expect(screen.getByText('Unable to load data')).toBeInTheDocument();
    });

    // Mock successful retry
    productsApi.getProducts.mockResolvedValueOnce(mockPagedData);

    const retryBtn = screen.getByRole('button', { name: 'Retry' });
    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(screen.getByText('Noise Canceling Headphones')).toBeInTheDocument();
    });
  });

  it('opens and closes mobile filter drawer', async () => {
    renderProducts();

    await waitFor(() => {
      expect(screen.getByText('Noise Canceling Headphones')).toBeInTheDocument();
    });

    const mobileFiltersBtn = screen.getByRole('button', { name: /^Filters/i });
    fireEvent.click(mobileFiltersBtn);

    // Drawer opens with title Filters
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    const showResultsBtn = screen.getByRole('button', { name: 'Show results' });
    fireEvent.click(showResultsBtn);

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});
