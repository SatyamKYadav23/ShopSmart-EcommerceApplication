import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CartProvider, useCart } from './CartContext';
import * as cartApi from '../api/cart';
import * as AuthContextModule from './AuthContext';
import { ToastProvider } from '../components/ui/Toast';

vi.mock('../api/cart', () => ({
  getCart: vi.fn(),
  addCartItem: vi.fn(),
  updateCartItem: vi.fn(),
  removeCartItem: vi.fn(),
  clearCart: vi.fn(),
}));

vi.mock('./AuthContext', () => ({
  useAuth: vi.fn(),
}));

function CartConsumer({ onCartReady }) {
  const cartCtx = useCart();
  React.useEffect(() => {
    onCartReady?.(cartCtx);
  }, [cartCtx, onCartReady]);

  return (
    <div>
      <div data-testid="item-count">{cartCtx.itemCount}</div>
      <div data-testid="cart-items">{JSON.stringify(cartCtx.cart.items)}</div>
      <button onClick={() => cartCtx.addToCart(101, 1).catch(() => {})}>Add Item</button>
      <button onClick={() => cartCtx.emptyCart().catch(() => {})}>Empty Cart</button>
    </div>
  );
}

function renderWithProviders(authValue) {
  AuthContextModule.useAuth.mockReturnValue(authValue);
  return render(
    <ToastProvider>
      <CartProvider>
        <CartConsumer />
      </CartProvider>
    </ToastProvider>
  );
}

describe('CartContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads the cart when user is authenticated', async () => {
    cartApi.getCart.mockResolvedValueOnce({
      items: [{ id: 1, productId: 101, quantity: 2, lineTotal: 500 }],
      subtotal: 500,
      itemCount: 2,
    });

    renderWithProviders({ isAuthenticated: true, user: { name: 'Alice' } });

    await waitFor(() => {
      expect(screen.getByTestId('item-count')).toHaveTextContent('2');
    });
    expect(cartApi.getCart).toHaveBeenCalledTimes(1);
  });

  it('resets cart to empty when user is a guest', () => {
    renderWithProviders({ isAuthenticated: false, user: null });

    expect(screen.getByTestId('item-count')).toHaveTextContent('0');
    expect(screen.getByTestId('cart-items')).toHaveTextContent('[]');
    expect(cartApi.getCart).not.toHaveBeenCalled();
  });

  it('addToCart calls API and updates cart state and itemCount', async () => {
    cartApi.getCart.mockResolvedValueOnce({
      items: [],
      subtotal: 0,
      itemCount: 0,
    });
    cartApi.addCartItem.mockResolvedValueOnce({
      items: [{ id: 1, productId: 101, quantity: 1, lineTotal: 250 }],
      subtotal: 250,
      itemCount: 1,
    });

    renderWithProviders({ isAuthenticated: true, user: { name: 'Alice' } });

    await act(async () => {
      screen.getByText('Add Item').click();
    });

    expect(cartApi.addCartItem).toHaveBeenCalledWith(101, 1);
    expect(screen.getByTestId('item-count')).toHaveTextContent('1');
  });

  it('shows error toast and rethrows when addToCart fails', async () => {
    cartApi.getCart.mockResolvedValueOnce({
      items: [],
      subtotal: 0,
      itemCount: 0,
    });
    cartApi.addCartItem.mockRejectedValueOnce({
      response: {
        data: { message: 'Only 2 left in stock' },
      },
    });

    renderWithProviders({ isAuthenticated: true, user: { name: 'Alice' } });

    await act(async () => {
      screen.getByText('Add Item').click();
    });

    expect(screen.getByText('Only 2 left in stock')).toBeInTheDocument();
  });
});
