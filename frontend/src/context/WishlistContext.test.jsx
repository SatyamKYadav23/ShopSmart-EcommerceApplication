import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { WishlistProvider, useWishlist } from './WishlistContext';
import * as wishlistApi from '../api/wishlist';
import * as AuthContextModule from './AuthContext';
import * as eventsApi from '../api/events';
import { ToastProvider } from '../components/ui/Toast';
import { TOKEN_KEY } from '../utils/constants';

vi.mock('../api/wishlist', () => ({
  getWishlistIds: vi.fn(),
  addToWishlist: vi.fn(),
  removeFromWishlist: vi.fn(),
}));

vi.mock('../api/events', () => ({
  sendEvent: vi.fn(),
}));

vi.mock('./AuthContext', () => ({
  useAuth: vi.fn(),
}));

function WishlistConsumer() {
  const { wishlistIds, isWishlisted, toggle } = useWishlist();
  const location = useLocation();

  return (
    <div>
      <div data-testid="wishlist-count">{wishlistIds.size}</div>
      <div data-testid="is-10">{isWishlisted(10) ? 'yes' : 'no'}</div>
      <div data-testid="is-99">{isWishlisted(99) ? 'yes' : 'no'}</div>
      <div data-testid="current-path">{location.pathname}</div>
      <button onClick={() => toggle(10).catch(() => {})}>Toggle 10</button>
      <button onClick={() => toggle(99).catch(() => {})}>Toggle 99</button>
    </div>
  );
}

function renderWithProviders(authValue, initialPath = '/') {
  AuthContextModule.useAuth.mockReturnValue(authValue);
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={[initialPath]}>
        <WishlistProvider>
          <WishlistConsumer />
          <Routes>
            <Route path="*" element={null} />
          </Routes>
        </WishlistProvider>
      </MemoryRouter>
    </ToastProvider>
  );
}

describe('WishlistContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('loads wishlist product ids when user is authenticated', async () => {
    wishlistApi.getWishlistIds.mockResolvedValueOnce([10, 20]);

    renderWithProviders({ isAuthenticated: true, user: { name: 'Alice' } });

    await waitFor(() => {
      expect(screen.getByTestId('is-10')).toHaveTextContent('yes');
      expect(screen.getByTestId('is-99')).toHaveTextContent('no');
      expect(screen.getByTestId('wishlist-count')).toHaveTextContent('2');
    });
    expect(wishlistApi.getWishlistIds).toHaveBeenCalledTimes(1);
  });

  it('toggle is optimistic and updates state immediately', async () => {
    wishlistApi.getWishlistIds.mockResolvedValueOnce([10]);
    wishlistApi.removeFromWishlist.mockResolvedValueOnce();

    renderWithProviders({ isAuthenticated: true, user: { name: 'Alice' } });

    await waitFor(() => {
      expect(screen.getByTestId('is-10')).toHaveTextContent('yes');
    });

    await act(async () => {
      screen.getByText('Toggle 10').click();
    });

    expect(wishlistApi.removeFromWishlist).toHaveBeenCalledWith(10);
    expect(screen.getByTestId('is-10')).toHaveTextContent('no');
  });

  it('rolls back optimistic update and shows error toast on failure', async () => {
    wishlistApi.getWishlistIds.mockResolvedValueOnce([]);
    wishlistApi.addToWishlist.mockRejectedValueOnce({
      response: {
        data: { message: 'Product not found' },
      },
    });

    renderWithProviders({ isAuthenticated: true, user: { name: 'Alice' } });

    await waitFor(() => {
      expect(screen.getByTestId('is-99')).toHaveTextContent('no');
    });

    await act(async () => {
      screen.getByText('Toggle 99').click();
    });

    // Rolled back
    expect(screen.getByTestId('is-99')).toHaveTextContent('no');
    expect(screen.getByText('Product not found')).toBeInTheDocument();
  });

  it('redirects guest to /login with toast when trying to toggle', async () => {
    renderWithProviders({ isAuthenticated: false, user: null });

    expect(screen.getByTestId('wishlist-count')).toHaveTextContent('0');

    await act(async () => {
      screen.getByText('Toggle 10').click();
    });

    expect(
      screen.getByText('Log in to save items to your wishlist.')
    ).toBeInTheDocument();
    expect(screen.getByTestId('current-path')).toHaveTextContent('/login');
    expect(wishlistApi.addToWishlist).not.toHaveBeenCalled();
    expect(wishlistApi.removeFromWishlist).not.toHaveBeenCalled();
  });

  it('tracks WISHLIST after a successful add, not on removal and not after a rolled-back toggle', async () => {
    localStorage.setItem(TOKEN_KEY, 'test-token');
    wishlistApi.getWishlistIds.mockResolvedValueOnce([10]);
    wishlistApi.addToWishlist.mockResolvedValueOnce({});
    wishlistApi.removeFromWishlist.mockResolvedValueOnce({});

    renderWithProviders({ isAuthenticated: true, user: { name: 'Alice' } });

    await waitFor(() => {
      expect(screen.getByTestId('is-10')).toHaveTextContent('yes');
    });

    // 1. Successful add (product 99 was not wishlisted)
    await act(async () => {
      screen.getByText('Toggle 99').click();
    });
    expect(eventsApi.sendEvent).toHaveBeenCalledWith(99, 'WISHLIST');
    expect(eventsApi.sendEvent).toHaveBeenCalledTimes(1);

    // 2. Removal (product 10 was wishlisted)
    eventsApi.sendEvent.mockClear();
    await act(async () => {
      screen.getByText('Toggle 10').click();
    });
    expect(wishlistApi.removeFromWishlist).toHaveBeenCalledWith(10);
    expect(eventsApi.sendEvent).not.toHaveBeenCalled();

    // 3. Rolled-back toggle on error (attempting to add product 99 which fails)
    eventsApi.sendEvent.mockClear();
    // 99 was added earlier, but let's toggle a new one: say 99 is toggled again or another
    wishlistApi.addToWishlist.mockRejectedValueOnce(new Error('Network error'));
    // Since 10 was removed, toggling 10 tries to add it back
    await act(async () => {
      screen.getByText('Toggle 10').click();
    });
    expect(eventsApi.sendEvent).not.toHaveBeenCalled();
  });
});
