import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Cart from './Cart';
import * as CartContextModule from '../context/CartContext';
import * as ToastModule from '../components/ui/Toast';

vi.mock('../context/CartContext', () => ({
  useCart: vi.fn(),
}));

vi.mock('../components/ui/Toast', () => ({
  useToast: vi.fn(),
}));

describe('Cart page', () => {
  let mockRefreshCart;
  let mockUpdateItem;
  let mockRemoveItem;
  let mockEmptyCart;
  let mockToast;

  const mockItems = [
    {
      id: 1,
      quantity: 1,
      lineTotal: 2999,
      product: {
        id: 101,
        name: 'Wireless Mechanical Keyboard',
        price: 2999,
        brand: 'Keychron',
        stock: 10,
        imageUrl: 'https://images.example.com/keyboard.jpg',
      },
    },
    {
      id: 2,
      quantity: 2,
      lineTotal: 2498,
      product: {
        id: 102,
        name: 'Ergonomic Vertical Mouse',
        price: 1249,
        brand: 'Logitech',
        stock: 8,
        imageUrl: 'https://images.example.com/mouse.jpg',
      },
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();

    mockRefreshCart = vi.fn().mockResolvedValue({});
    mockUpdateItem = vi.fn().mockResolvedValue({});
    mockRemoveItem = vi.fn().mockResolvedValue({});
    mockEmptyCart = vi.fn().mockResolvedValue({});

    mockToast = {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
    };
    ToastModule.useToast.mockReturnValue(mockToast);

    CartContextModule.useCart.mockReturnValue({
      cart: {
        items: mockItems,
        subtotal: 5497,
        itemCount: 3,
      },
      loading: false,
      error: null,
      refreshCart: mockRefreshCart,
      updateItem: mockUpdateItem,
      removeItem: mockRemoveItem,
      emptyCart: mockEmptyCart,
    });
  });

  const renderComponent = () => {
    return render(
      <MemoryRouter initialEntries={['/cart']}>
        <Routes>
          <Route path="/cart" element={<Cart />} />
          <Route path="/products" element={<div>Products Page</div>} />
          <Route path="/checkout" element={<div>Checkout Page</div>} />
        </Routes>
      </MemoryRouter>
    );
  };

  it('calls refreshCart on mount', () => {
    renderComponent();
    expect(mockRefreshCart).toHaveBeenCalledTimes(1);
  });

  it('renders skeleton while loading with no items', () => {
    CartContextModule.useCart.mockReturnValue({
      cart: { items: [], subtotal: 0, itemCount: 0 },
      loading: true,
      error: null,
      refreshCart: mockRefreshCart,
      updateItem: mockUpdateItem,
      removeItem: mockRemoveItem,
      emptyCart: mockEmptyCart,
    });

    renderComponent();

    const skeletons = document.querySelectorAll('.animate-pulse');
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it('renders error state with Retry button which calls refreshCart again', () => {
    CartContextModule.useCart.mockReturnValue({
      cart: { items: [], subtotal: 0, itemCount: 0 },
      loading: false,
      error: 'Failed to load shopping cart',
      refreshCart: mockRefreshCart,
      updateItem: mockUpdateItem,
      removeItem: mockRemoveItem,
      emptyCart: mockEmptyCart,
    });

    renderComponent();

    expect(screen.getByText('Failed to load shopping cart')).toBeInTheDocument();
    const retryBtn = screen.getByRole('button', { name: /retry/i });
    expect(retryBtn).toBeInTheDocument();

    fireEvent.click(retryBtn);
    expect(mockRefreshCart).toHaveBeenCalledTimes(2); // on mount + on retry
  });

  it('renders empty state with "Start shopping" link when cart is empty', () => {
    CartContextModule.useCart.mockReturnValue({
      cart: { items: [], subtotal: 0, itemCount: 0 },
      loading: false,
      error: null,
      refreshCart: mockRefreshCart,
      updateItem: mockUpdateItem,
      removeItem: mockRemoveItem,
      emptyCart: mockEmptyCart,
    });

    renderComponent();

    expect(screen.getByText('Your cart is empty')).toBeInTheDocument();
    const startShoppingLink = screen.getByRole('link', { name: 'Start shopping' });
    expect(startShoppingLink).toHaveAttribute('href', '/products');
  });

  it('renders all cart lines and the order summary from context', () => {
    renderComponent();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Shopping cart (3 items)');
    expect(screen.getByText('Wireless Mechanical Keyboard')).toBeInTheDocument();
    expect(screen.getByText('Ergonomic Vertical Mouse')).toBeInTheDocument();

    expect(screen.getByText('Subtotal (3 items)')).toBeInTheDocument();
    expect(screen.getAllByText('₹5,497').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Free')).toBeInTheDocument();
  });

  it('calls updateItem with item id and new value when changing quantity and disables stepper while pending', async () => {
    let resolveUpdate;
    const updatePromise = new Promise((resolve) => {
      resolveUpdate = resolve;
    });
    mockUpdateItem.mockReturnValueOnce(updatePromise);

    renderComponent();

    const increaseBtns = screen.getAllByRole('button', { name: 'Increase quantity' });
    fireEvent.click(increaseBtns[0]);

    expect(mockUpdateItem).toHaveBeenCalledWith(1, 2);

    // While pending, the first item's stepper is disabled
    const quantityInputs = screen.getAllByRole('textbox', { name: 'Quantity' });
    expect(quantityInputs[0]).toBeDisabled();
    // The second item's stepper is NOT disabled
    expect(quantityInputs[1]).toBeEnabled();

    // Resolve update
    await act(async () => {
      resolveUpdate({});
    });

    expect(quantityInputs[0]).toBeEnabled();
  });

  it('restores previous quantity if updateItem fails', async () => {
    mockUpdateItem.mockRejectedValueOnce(new Error('Server error'));

    renderComponent();

    const increaseBtns = screen.getAllByRole('button', { name: 'Increase quantity' });
    fireEvent.click(increaseBtns[0]);

    await waitFor(() => {
      expect(mockUpdateItem).toHaveBeenCalledWith(1, 2);
    });

    // Old quantity is retained
    const quantityInputs = screen.getAllByRole('textbox', { name: 'Quantity' });
    expect(quantityInputs[0]).toHaveValue('1');
  });

  it('calls removeItem and shows a toast when removing a line', async () => {
    renderComponent();

    const removeBtn = screen.getByRole('button', {
      name: 'Remove Wireless Mechanical Keyboard from cart',
    });
    fireEvent.click(removeBtn);

    await waitFor(() => {
      expect(mockRemoveItem).toHaveBeenCalledWith(1);
      expect(mockToast.success).toHaveBeenCalledWith(
        'Removed Wireless Mechanical Keyboard from cart'
      );
    });
  });

  it('handles "Clear cart" modal workflow: cancel keeps cart, confirm calls emptyCart', async () => {
    renderComponent();

    // Click Clear cart button to open modal
    const clearCartBtn = screen.getByRole('button', { name: 'Clear cart' });
    fireEvent.click(clearCartBtn);

    expect(
      screen.getByText('Remove all items from your cart?')
    ).toBeInTheDocument();

    // Click Cancel
    const cancelBtn = screen.getByRole('button', { name: 'Cancel' });
    fireEvent.click(cancelBtn);

    expect(mockEmptyCart).not.toHaveBeenCalled();
    expect(
      screen.queryByText('Remove all items from your cart?')
    ).not.toBeInTheDocument();

    // Open modal again and Confirm
    fireEvent.click(clearCartBtn);
    const modalClearBtn = screen.getAllByRole('button', { name: 'Clear cart' })[1];
    fireEvent.click(modalClearBtn);

    await waitFor(() => {
      expect(mockEmptyCart).toHaveBeenCalledTimes(1);
    });
  });

  it('disables "Proceed to checkout" and shows explanation when an item exceeds stock', () => {
    const invalidItems = [
      {
        id: 1,
        quantity: 12,
        lineTotal: 35988,
        product: {
          id: 101,
          name: 'Wireless Mechanical Keyboard',
          price: 2999,
          stock: 5,
        },
      },
    ];

    CartContextModule.useCart.mockReturnValue({
      cart: {
        items: invalidItems,
        subtotal: 35988,
        itemCount: 12,
      },
      loading: false,
      error: null,
      refreshCart: mockRefreshCart,
      updateItem: mockUpdateItem,
      removeItem: mockRemoveItem,
      emptyCart: mockEmptyCart,
    });

    renderComponent();

    expect(
      screen.getByText(
        'Please reduce the quantity of items marked with stock warnings before proceeding to checkout.'
      )
    ).toBeInTheDocument();

    const checkoutBtn = screen.getByRole('button', { name: 'Proceed to checkout' });
    expect(checkoutBtn).toBeDisabled();
  });

  it('enables "Proceed to checkout" and links to /checkout when all lines are valid', () => {
    renderComponent();

    expect(
      screen.queryByText(
        'Please reduce the quantity of items marked with stock warnings before proceeding to checkout.'
      )
    ).not.toBeInTheDocument();

    const checkoutBtn = screen.getByRole('button', { name: 'Proceed to checkout' });
    expect(checkoutBtn).toBeEnabled();

    const checkoutLink = screen.getByRole('link', { name: 'Proceed to checkout' });
    expect(checkoutLink).toHaveAttribute('href', '/checkout');
  });
});
