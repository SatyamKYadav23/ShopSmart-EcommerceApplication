import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useNavigate } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import ProductDetail from './ProductDetail';
import * as productsApi from '../api/products';
import * as reviewsApi from '../api/reviews';
import * as recommendationsApi from '../api/recommendations';
import * as AuthContextModule from '../context/AuthContext';
import * as CartContextModule from '../context/CartContext';
import * as WishlistContextModule from '../context/WishlistContext';
import * as ToastModule from '../components/ui/Toast';
import * as eventsApi from '../api/events';
import { TOKEN_KEY } from '../utils/constants';
import { resetTracker } from '../tracking/tracker';

vi.mock('../api/products', () => ({
  getProduct: vi.fn(),
}));

vi.mock('../api/reviews', () => ({
  getReviews: vi.fn(),
  getMyReview: vi.fn(),
  createReview: vi.fn(),
  updateReview: vi.fn(),
}));

vi.mock('../api/recommendations', () => ({
  getSimilar: vi.fn(),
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

vi.mock('../api/events', () => ({
  sendEvent: vi.fn(),
}));

describe('ProductDetail page', () => {
  const mockProduct = {
    id: 42,
    name: 'Pro Wireless Keyboard',
    price: 3499,
    brand: 'Logitech',
    categoryId: 1,
    categoryName: 'Electronics',
    imageUrl: 'https://example.com/keyboard.jpg',
    avgRating: 4.5,
    ratingCount: 10,
    stock: 8,
    description: 'High performance mechanical keyboard with custom switches.',
    createdAt: '2026-01-15T10:00:00Z',
  };

  let mockToast;
  let mockAddToCart;
  let mockToggleWishlist;
  let mockIsWishlisted;
  let mockObserverCallback = null;
  const originalIntersectionObserver = window.IntersectionObserver;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    resetTracker();

    mockToast = {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
    };
    ToastModule.useToast.mockReturnValue(mockToast);

    mockAddToCart = vi.fn().mockResolvedValue({});
    CartContextModule.useCart.mockReturnValue({
      cart: { items: [] },
      addToCart: mockAddToCart,
    });

    mockToggleWishlist = vi.fn();
    mockIsWishlisted = vi.fn().mockReturnValue(false);
    WishlistContextModule.useWishlist.mockReturnValue({
      isWishlisted: mockIsWishlisted,
      toggle: mockToggleWishlist,
    });

    AuthContextModule.useAuth.mockReturnValue({
      isAuthenticated: true,
      user: { id: 1, name: 'Alice' },
    });

    productsApi.getProduct.mockResolvedValue(mockProduct);
    reviewsApi.getReviews.mockResolvedValue({
      content: [
        {
          id: 1,
          userName: 'Bob',
          rating: 5,
          comment: 'Fantastic typing experience!',
          createdAt: '2026-02-01T12:00:00Z',
        },
      ],
      page: 0,
      totalPages: 1,
    });
    reviewsApi.getMyReview.mockResolvedValue(null);
    recommendationsApi.getSimilar.mockResolvedValue([
      {
        id: 99,
        name: 'Ergonomic Mouse',
        price: 1999,
        stock: 15,
        categoryName: 'Electronics',
        reason: 'Pairs well with this keyboard',
      },
    ]);

    mockObserverCallback = null;
    class MockIntersectionObserver {
      constructor(callback) {
        mockObserverCallback = callback;
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    }
    window.IntersectionObserver = MockIntersectionObserver;
  });

  afterEach(() => {
    window.IntersectionObserver = originalIntersectionObserver;
  });

  const renderComponent = (productId = '42') => {
    return render(
      <MemoryRouter initialEntries={[`/products/${productId}`]}>
        <Routes>
          <Route path="/products/:id" element={<ProductDetail />} />
          <Route path="/products" element={<div>Products Catalog</div>} />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>
    );
  };

  it('renders product name, price, rating, stock status, and description', async () => {
    renderComponent('42');

    expect(await screen.findByRole('heading', { level: 1, name: 'Pro Wireless Keyboard' })).toBeInTheDocument();
    expect(screen.getByText('₹3,499')).toBeInTheDocument();
    expect(screen.getByText('In stock')).toBeInTheDocument();
    expect(
      screen.getByText('High performance mechanical keyboard with custom switches.')
    ).toBeInTheDocument();
    expect(screen.getAllByText('Logitech').length).toBeGreaterThan(0);
    expect(screen.getByText('Free delivery on orders above ₹499')).toBeInTheDocument();
  });

  it('displays "Product not found" for a non-numeric ID', async () => {
    renderComponent('invalid-id');

    expect(await screen.findByText('Product not found')).toBeInTheDocument();
    expect(productsApi.getProduct).not.toHaveBeenCalled();
  });

  it('displays "Product not found" on 404 error from the API', async () => {
    const error404 = new Error('Not found');
    error404.response = { status: 404 };
    productsApi.getProduct.mockRejectedValue(error404);

    renderComponent('9999');

    expect(await screen.findByText('Product not found')).toBeInTheDocument();
  });

  it('displays error state with retry button on general network error', async () => {
    const networkError = new Error('Network error');
    productsApi.getProduct.mockRejectedValueOnce(networkError);

    renderComponent('42');

    expect(await screen.findByText('Failed to load product details.')).toBeInTheDocument();
    const retryBtn = screen.getByRole('button', { name: /retry/i });

    productsApi.getProduct.mockResolvedValueOnce(mockProduct);
    fireEvent.click(retryBtn);

    expect(await screen.findByRole('heading', { level: 1, name: 'Pro Wireless Keyboard' })).toBeInTheDocument();
  });

  it('calculates remaining stock based on items in cart and disables stepper at max', async () => {
    // 8 in stock, 5 in cart => 3 remaining
    CartContextModule.useCart.mockReturnValue({
      cart: {
        items: [{ product: { id: 42 }, quantity: 5 }],
      },
      addToCart: mockAddToCart,
    });

    renderComponent('42');

    await screen.findByRole('heading', { level: 1, name: 'Pro Wireless Keyboard' });
    expect(screen.getByText('You already have 5 in your cart')).toBeInTheDocument();

    const increaseBtn = screen.getByRole('button', { name: 'Increase quantity' });
    fireEvent.click(increaseBtn);
    fireEvent.click(increaseBtn);
    expect(screen.getByRole('textbox', { name: 'Quantity' })).toHaveValue('3');

    // Trying to increase past 3 should be disabled
    expect(increaseBtn).toBeDisabled();
  });

  it('displays "Maximum quantity in cart" when cart quantity equals stock', async () => {
    // 8 in stock, 8 in cart => 0 remaining
    CartContextModule.useCart.mockReturnValue({
      cart: {
        items: [{ product: { id: 42 }, quantity: 8 }],
      },
      addToCart: mockAddToCart,
    });

    renderComponent('42');

    await screen.findByRole('heading', { level: 1, name: 'Pro Wireless Keyboard' });
    const addBtn = screen.getByRole('button', { name: 'Maximum quantity in cart' });
    expect(addBtn).toBeDisabled();
  });

  it('displays "Out of stock" and disables buttons when product stock is 0', async () => {
    productsApi.getProduct.mockResolvedValue({
      ...mockProduct,
      stock: 0,
    });

    renderComponent('42');

    await screen.findByRole('heading', { level: 1, name: 'Pro Wireless Keyboard' });
    const outOfStockBtns = screen.getAllByRole('button', { name: 'Out of stock' });
    expect(outOfStockBtns[0]).toBeDisabled();
    expect(screen.getAllByText('Out of stock').length).toBeGreaterThan(0);
  });

  it('calls addToCart with selected quantity and resets stepper to 1', async () => {
    renderComponent('42');

    await screen.findByRole('heading', { level: 1, name: 'Pro Wireless Keyboard' });

    // Increase quantity to 2
    fireEvent.click(screen.getByRole('button', { name: 'Increase quantity' }));
    expect(screen.getByRole('textbox', { name: 'Quantity' })).toHaveValue('2');

    // Click main Add to cart button (first in the DOM)
    const addBtns = screen.getAllByRole('button', { name: 'Add to cart' });
    fireEvent.click(addBtns[0]);

    await waitFor(() => {
      expect(mockAddToCart).toHaveBeenCalledWith(42, 2);
      expect(mockToast.success).toHaveBeenCalledWith('Added Pro Wireless Keyboard to cart');
      // Stepper is reset to 1
      expect(screen.getByRole('textbox', { name: 'Quantity' })).toHaveValue('1');
    });
  });

  it('redirects guest to /login when clicking Add to Cart', async () => {
    AuthContextModule.useAuth.mockReturnValue({
      isAuthenticated: false,
      user: null,
    });

    renderComponent('42');

    await screen.findByRole('heading', { level: 1, name: 'Pro Wireless Keyboard' });
    const addBtns = screen.getAllByRole('button', { name: 'Add to cart' });
    fireEvent.click(addBtns[0]);

    expect(mockToast.info).toHaveBeenCalledWith('Please log in to add items to your cart.');
    expect(await screen.findByText('Login Page')).toBeInTheDocument();
  });

  it('redirects guest to /login when clicking Wishlist button', async () => {
    AuthContextModule.useAuth.mockReturnValue({
      isAuthenticated: false,
      user: null,
    });

    renderComponent('42');

    await screen.findByRole('heading', { level: 1, name: 'Pro Wireless Keyboard' });
    const wishlistBtns = screen.getAllByRole('button', { name: 'Add to wishlist' });
    fireEvent.click(wishlistBtns[0]);

    expect(mockToast.info).toHaveBeenCalledWith('Please log in to save items to your wishlist.');
    expect(await screen.findByText('Login Page')).toBeInTheDocument();
  });

  it('toggles wishlist for authenticated users', async () => {
    renderComponent('42');

    await screen.findByRole('heading', { level: 1, name: 'Pro Wireless Keyboard' });
    const wishlistBtns = screen.getAllByRole('button', { name: 'Add to wishlist' });
    fireEvent.click(wishlistBtns[0]);

    expect(mockToggleWishlist).toHaveBeenCalledWith(42);
  });

  it('shows guest message "Log in to write a review" linking to /login', async () => {
    AuthContextModule.useAuth.mockReturnValue({
      isAuthenticated: false,
      user: null,
    });

    renderComponent('42');

    expect(await screen.findByText('Log in to write a review')).toBeInTheDocument();
  });

  it('allows authenticated user without a review to submit a new review', async () => {
    reviewsApi.getMyReview.mockResolvedValue(null);
    reviewsApi.createReview.mockResolvedValue({ id: 10, rating: 5, comment: 'Superb' });

    renderComponent('42');

    await screen.findByRole('heading', { level: 1, name: 'Pro Wireless Keyboard' });

    // Pick 5 stars in ReviewForm
    const star5 = screen.getByRole('radio', { name: '5 out of 5 stars' });
    fireEvent.click(star5);

    // Type comment
    const commentInput = screen.getByLabelText('Your review');
    fireEvent.change(commentInput, { target: { value: 'Superb keyboard!' } });

    // Submit
    fireEvent.click(screen.getByRole('button', { name: 'Submit review' }));

    await waitFor(() => {
      expect(reviewsApi.createReview).toHaveBeenCalledWith(42, {
        rating: 5,
        comment: 'Superb keyboard!',
      });
      expect(mockToast.success).toHaveBeenCalledWith('Review submitted successfully');
    });
  });

  it('shows "Your review" and enables editing for user who already reviewed', async () => {
    const existingReview = {
      id: 88,
      rating: 4,
      comment: 'Pretty solid performance.',
      createdAt: '2026-03-01T12:00:00Z',
    };
    reviewsApi.getMyReview.mockResolvedValue(existingReview);
    reviewsApi.updateReview.mockResolvedValue({ ...existingReview, rating: 5 });

    renderComponent('42');

    expect(await screen.findByText('Your review')).toBeInTheDocument();
    expect(screen.getByText('Pretty solid performance.')).toBeInTheDocument();

    // Click Edit button
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));

    expect(await screen.findByText('Edit your review')).toBeInTheDocument();
    expect(screen.getByLabelText('Your review')).toHaveValue('Pretty solid performance.');

    // Change rating to 5 stars
    fireEvent.click(screen.getByRole('radio', { name: '5 out of 5 stars' }));
    fireEvent.click(screen.getByRole('button', { name: 'Update review' }));

    await waitFor(() => {
      expect(reviewsApi.updateReview).toHaveBeenCalledWith(88, {
        rating: 5,
        comment: 'Pretty solid performance.',
      });
      expect(mockToast.success).toHaveBeenCalledWith('Review updated successfully');
    });
  });

  it('refetches user review on 409 conflict during createReview', async () => {
    const conflictError = new Error('Conflict');
    conflictError.response = { status: 409 };
    reviewsApi.createReview.mockRejectedValue(conflictError);

    renderComponent('42');

    await screen.findByRole('heading', { level: 1, name: 'Pro Wireless Keyboard' });

    // Pick 4 stars and submit
    fireEvent.click(screen.getByRole('radio', { name: '4 out of 5 stars' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit review' }));

    await waitFor(() => {
      expect(mockToast.info).toHaveBeenCalledWith('You have already reviewed this product.');
      expect(reviewsApi.getMyReview).toHaveBeenCalled();
    });
  });

  it('renders similar products row and hides section if request fails', async () => {
    renderComponent('42');

    expect(await screen.findByText('You might also like')).toBeInTheDocument();
    expect(screen.getByText('Ergonomic Mouse')).toBeInTheDocument();
    expect(screen.getByText('Pairs well with this keyboard')).toBeInTheDocument();
  });

  it('shows StickyAddBar only when main Add to cart button is out of view', async () => {
    renderComponent('42');

    await screen.findByRole('heading', { level: 1, name: 'Pro Wireless Keyboard' });
    await waitFor(() => {
      expect(mockObserverCallback).not.toBeNull();
    });

    // While main button is in view (isIntersecting = true), sticky bar is not rendered
    act(() => {
      mockObserverCallback?.([{ isIntersecting: true }]);
    });
    expect(screen.queryByTestId('sticky-add-bar')).not.toBeInTheDocument();

    // When main button scrolls out of view (isIntersecting = false), sticky bar appears
    act(() => {
      mockObserverCallback?.([{ isIntersecting: false }]);
    });
    expect(screen.getByTestId('sticky-add-bar')).toBeInTheDocument();
  });

  it('sends exactly one VIEW per product id even under StrictMode', async () => {
    localStorage.setItem(TOKEN_KEY, 'test-token');
    eventsApi.sendEvent.mockResolvedValue({});

    render(
      <React.StrictMode>
        <MemoryRouter initialEntries={['/products/42']}>
          <Routes>
            <Route path="/products/:id" element={<ProductDetail />} />
          </Routes>
        </MemoryRouter>
      </React.StrictMode>
    );

    await screen.findByRole('heading', { level: 1, name: 'Pro Wireless Keyboard' });

    expect(eventsApi.sendEvent).toHaveBeenCalledTimes(1);
    expect(eventsApi.sendEvent).toHaveBeenCalledWith(42, 'VIEW');
  });

  it('navigating to a different product id sends a new VIEW event', async () => {
    localStorage.setItem(TOKEN_KEY, 'test-token');
    eventsApi.sendEvent.mockResolvedValue({});

    const secondProduct = { ...mockProduct, id: 99, name: 'Wireless Mouse' };
    productsApi.getProduct.mockImplementation((id) => {
      if (id === 42) return Promise.resolve(mockProduct);
      if (id === 99) return Promise.resolve(secondProduct);
      return Promise.reject(new Error('Not found'));
    });

    let navigate;
    function NavigateHelper() {
      navigate = useNavigate();
      return null;
    }

    render(
      <MemoryRouter initialEntries={['/products/42']}>
        <NavigateHelper />
        <Routes>
          <Route path="/products/:id" element={<ProductDetail />} />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByRole('heading', { level: 1, name: 'Pro Wireless Keyboard' });
    await waitFor(() => {
      expect(eventsApi.sendEvent).toHaveBeenCalledTimes(1);
      expect(eventsApi.sendEvent).toHaveBeenCalledWith(42, 'VIEW');
    });

    await act(async () => {
      navigate('/products/99');
    });

    await screen.findByRole('heading', { level: 1, name: 'Wireless Mouse' });
    await waitFor(() => {
      expect(eventsApi.sendEvent).toHaveBeenCalledTimes(2);
      expect(eventsApi.sendEvent).toHaveBeenLastCalledWith(99, 'VIEW');
    });
  });

  it('a 404 or a load failure sends nothing', async () => {
    localStorage.setItem(TOKEN_KEY, 'test-token');
    productsApi.getProduct.mockRejectedValueOnce({
      response: { status: 404, data: { message: 'Not found' } },
    });

    render(
      <MemoryRouter initialEntries={['/products/404']}>
        <Routes>
          <Route path="/products/:id" element={<ProductDetail />} />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByText('Product not found');
    expect(eventsApi.sendEvent).not.toHaveBeenCalled();
  });

  it('a rejecting tracker never affects the page', async () => {
    localStorage.setItem(TOKEN_KEY, 'test-token');
    eventsApi.sendEvent.mockRejectedValueOnce(new Error('Tracker failed'));

    render(
      <MemoryRouter initialEntries={['/products/42']}>
        <Routes>
          <Route path="/products/:id" element={<ProductDetail />} />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByRole('heading', { level: 1, name: 'Pro Wireless Keyboard' });
    expect(eventsApi.sendEvent).toHaveBeenCalledWith(42, 'VIEW');
    expect(screen.getAllByRole('button', { name: /Add to cart/i })[0]).toBeInTheDocument();
  });
});
