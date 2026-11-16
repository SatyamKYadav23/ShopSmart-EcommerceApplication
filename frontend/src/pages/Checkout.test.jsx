import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Checkout from './Checkout';
import * as CartContextModule from '../context/CartContext';
import * as AuthContextModule from '../context/AuthContext';
import * as ToastModule from '../components/ui/Toast';
import * as OrdersApi from '../api/orders';

vi.mock('../context/CartContext', () => ({
  useCart: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../components/ui/Toast', () => ({
  useToast: vi.fn(),
}));

vi.mock('../api/orders', () => ({
  placeOrder: vi.fn(),
}));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('Checkout page', () => {
  let mockRefreshCart;
  let mockToast;

  const validCart = {
    items: [
      {
        id: 1,
        quantity: 2,
        lineTotal: 1998,
        product: {
          id: 101,
          name: 'Noise Cancelling Headphones',
          price: 999,
          stock: 10,
          imageUrl: 'https://images.example.com/headphones.jpg',
        },
      },
    ],
    subtotal: 1998,
    itemCount: 2,
  };

  beforeEach(() => {
    vi.clearAllMocks();

    mockRefreshCart = vi.fn().mockResolvedValue(validCart);
    mockToast = {
      info: vi.fn(),
      error: vi.fn(),
      success: vi.fn(),
    };

    CartContextModule.useCart.mockReturnValue({
      cart: validCart,
      loading: false,
      refreshCart: mockRefreshCart,
    });

    AuthContextModule.useAuth.mockReturnValue({
      user: { id: 1, name: 'Alice Smith', email: 'alice@example.com' },
      isAuthenticated: true,
    });

    ToastModule.useToast.mockReturnValue(mockToast);
  });

  const renderComponent = () => {
    return render(
      <MemoryRouter initialEntries={['/checkout']}>
        <Routes>
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/cart" element={<div>Cart Page</div>} />
          <Route path="/orders/:id/success" element={<div>Success Page</div>} />
        </Routes>
      </MemoryRouter>
    );
  };

  it('redirects to /cart for an empty cart', async () => {
    const emptyCart = { items: [], subtotal: 0, itemCount: 0 };
    mockRefreshCart.mockResolvedValueOnce(emptyCart);
    CartContextModule.useCart.mockReturnValue({
      cart: emptyCart,
      loading: false,
      refreshCart: mockRefreshCart,
    });

    renderComponent();

    await waitFor(() => {
      expect(mockToast.info).toHaveBeenCalledWith('Your cart is empty.');
      expect(mockNavigate).toHaveBeenCalledWith('/cart', { replace: true });
    });
  });

  it('redirects to /cart for an over-stock line', async () => {
    const overStockCart = {
      items: [
        {
          id: 1,
          quantity: 5,
          lineTotal: 4995,
          product: { id: 101, name: 'Rare Item', price: 999, stock: 2 },
        },
      ],
      subtotal: 4995,
      itemCount: 5,
    };
    mockRefreshCart.mockResolvedValueOnce(overStockCart);
    CartContextModule.useCart.mockReturnValue({
      cart: overStockCart,
      loading: false,
      refreshCart: mockRefreshCart,
    });

    renderComponent();

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith(
        'Please fix the quantities in your cart first.'
      );
      expect(mockNavigate).toHaveBeenCalledWith('/cart', { replace: true });
    });
  });

  it('prefills full name from the authenticated user', async () => {
    renderComponent();

    await waitFor(() => {
      expect(screen.getByLabelText(/Full name/i)).toHaveValue('Alice Smith');
    });
  });

  it('validates each field rule and focuses first invalid field on submit', async () => {
    renderComponent();

    await waitFor(() => {
      expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
    });

    // Clear name
    const nameInput = screen.getByLabelText(/Full name/i);
    fireEvent.change(nameInput, { target: { value: '' } });

    // Enter bad phone
    const phoneInput = screen.getByLabelText(/Phone number/i);
    fireEvent.change(phoneInput, { target: { value: '123' } });

    // Enter short street
    const streetInput = screen.getByLabelText(/Street address/i);
    fireEvent.change(streetInput, { target: { value: 'St' } });

    // Empty city
    const cityInput = screen.getByLabelText(/City/i);
    fireEvent.change(cityInput, { target: { value: '' } });

    // 5-digit PIN
    const pinInput = screen.getByLabelText(/PIN code/i);
    fireEvent.change(pinInput, { target: { value: '12345' } });

    // Submit
    const submitBtn = screen.getByRole('button', { name: /Place order/i });
    fireEvent.click(submitBtn);

    expect(screen.getByText('Full name is required')).toBeInTheDocument();
    expect(
      screen.getByText('Phone must be 7 to 15 digits (spaces, hyphens and leading + allowed)')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Street address must be at least 5 characters')
    ).toBeInTheDocument();
    expect(screen.getByText('City is required')).toBeInTheDocument();
    expect(screen.getByText('PIN code must be exactly 6 digits')).toBeInTheDocument();

    // First invalid field (name) should have focus
    expect(document.activeElement).toBe(nameInput);

    // Test PIN with letters
    fireEvent.change(pinInput, { target: { value: 'abcde1' } });
    fireEvent.blur(pinInput);
    expect(screen.getByText('PIN code must be exactly 6 digits')).toBeInTheDocument();
  });

  it('selects COD as default, and choosing Card (demo) shows note with no card inputs', async () => {
    renderComponent();

    await waitFor(() => {
      expect(screen.getByLabelText(/Cash on Delivery/i)).toBeInTheDocument();
    });

    const codRadio = screen.getByLabelText(/Cash on Delivery/i);
    const cardRadio = screen.getByLabelText(/Card \(demo\)/i);

    expect(codRadio).toBeChecked();
    expect(cardRadio).not.toBeChecked();

    // Select Card (demo)
    fireEvent.click(cardRadio);
    expect(cardRadio).toBeChecked();

    // Info note appears
    expect(
      screen.getByText('Demo only: no card details are collected or stored.')
    ).toBeInTheDocument();

    // Assert NO card number, expiry, expiration or cvv inputs exist
    const allInputs = screen.getAllByRole('textbox');
    for (const input of allInputs) {
      const label = input.getAttribute('aria-label') || '';
      const name = input.getAttribute('name') || '';
      const placeholder = input.getAttribute('placeholder') || '';
      const combined = `${label} ${name} ${placeholder}`.toLowerCase();

      expect(combined).not.toMatch(/card number/i);
      expect(combined).not.toMatch(/expiry/i);
      expect(combined).not.toMatch(/expiration/i);
      expect(combined).not.toMatch(/cvv/i);
      expect(combined).not.toMatch(/cvc/i);
    }
  });

  it('calls placeOrder with exact payload including joined shippingAddress', async () => {
    OrdersApi.placeOrder.mockResolvedValueOnce({
      id: 501,
      status: 'PLACED',
      totalAmount: 1998,
    });

    renderComponent();

    await waitFor(() => {
      expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Phone number/i), {
      target: { value: '+91 9876543210' },
    });
    fireEvent.change(screen.getByLabelText(/Street address/i), {
      target: { value: '123 Market Street, Suite 400' },
    });
    fireEvent.change(screen.getByLabelText(/City/i), {
      target: { value: 'Mumbai' },
    });
    fireEvent.change(screen.getByLabelText(/PIN code/i), {
      target: { value: '400001' },
    });

    const submitBtn = screen.getByRole('button', { name: /Place order/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(OrdersApi.placeOrder).toHaveBeenCalledTimes(1);
      expect(OrdersApi.placeOrder).toHaveBeenCalledWith({
        paymentMethod: 'COD',
        shippingName: 'Alice Smith',
        shippingPhone: '+91 9876543210',
        shippingAddress: '123 Market Street, Suite 400, Mumbai - 400001',
      });
    });
  });

  it('guards against double submission resulting in exactly one placeOrder call', async () => {
    let resolveOrder;
    OrdersApi.placeOrder.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveOrder = resolve;
      })
    );

    renderComponent();

    await waitFor(() => {
      expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Phone number/i), {
      target: { value: '+91 9876543210' },
    });
    fireEvent.change(screen.getByLabelText(/Street address/i), {
      target: { value: '123 Market Street' },
    });
    fireEvent.change(screen.getByLabelText(/City/i), {
      target: { value: 'Mumbai' },
    });
    fireEvent.change(screen.getByLabelText(/PIN code/i), {
      target: { value: '400001' },
    });

    const submitBtn = screen.getByRole('button', { name: /Place order/i });

    // Double click rapidly
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    expect(OrdersApi.placeOrder).toHaveBeenCalledTimes(1);

    // Resolve the promise
    resolveOrder({ id: 502, status: 'PLACED' });

    await waitFor(() => {
      expect(mockRefreshCart).toHaveBeenCalled();
    });
  });

  it('on success refreshes the cart and navigates to the success page with replace', async () => {
    const mockOrder = { id: 777, status: 'PLACED', totalAmount: 1998 };
    OrdersApi.placeOrder.mockResolvedValueOnce(mockOrder);

    renderComponent();

    await waitFor(() => {
      expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Phone number/i), {
      target: { value: '+91 9876543210' },
    });
    fireEvent.change(screen.getByLabelText(/Street address/i), {
      target: { value: '123 Market Street' },
    });
    fireEvent.change(screen.getByLabelText(/City/i), {
      target: { value: 'Mumbai' },
    });
    fireEvent.change(screen.getByLabelText(/PIN code/i), {
      target: { value: '400001' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Place order/i }));

    await waitFor(() => {
      expect(mockRefreshCart).toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith('/orders/777/success', {
        replace: true,
        state: { order: mockOrder },
      });
    });
  });

  it('handles 409 conflict by showing banner with message, link to /cart, and refreshing cart', async () => {
    OrdersApi.placeOrder.mockRejectedValueOnce({
      response: {
        status: 409,
        data: { message: 'Only 1 unit available for Noise Cancelling Headphones.' },
      },
    });

    renderComponent();

    await waitFor(() => {
      expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Phone number/i), {
      target: { value: '+91 9876543210' },
    });
    fireEvent.change(screen.getByLabelText(/Street address/i), {
      target: { value: '123 Market Street' },
    });
    fireEvent.change(screen.getByLabelText(/City/i), {
      target: { value: 'Mumbai' },
    });
    fireEvent.change(screen.getByLabelText(/PIN code/i), {
      target: { value: '400001' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Place order/i }));

    await waitFor(() => {
      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent(
        'Only 1 unit available for Noise Cancelling Headphones.'
      );
      expect(screen.getByRole('link', { name: /Review your cart/i })).toHaveAttribute(
        'href',
        '/cart'
      );
      // Cart refreshed in background
      expect(mockRefreshCart).toHaveBeenCalled();
    });
  });

  it('redirects to /cart on 400 "Cart is empty"', async () => {
    OrdersApi.placeOrder.mockRejectedValueOnce({
      response: {
        status: 400,
        data: { message: 'Cart is empty' },
      },
    });

    renderComponent();

    await waitFor(() => {
      expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Phone number/i), {
      target: { value: '+91 9876543210' },
    });
    fireEvent.change(screen.getByLabelText(/Street address/i), {
      target: { value: '123 Market Street' },
    });
    fireEvent.change(screen.getByLabelText(/City/i), {
      target: { value: 'Mumbai' },
    });
    fireEvent.change(screen.getByLabelText(/PIN code/i), {
      target: { value: '400001' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Place order/i }));

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/cart', { replace: true });
    });
  });

  it('maps server fieldErrors to the matching inputs', async () => {
    OrdersApi.placeOrder.mockRejectedValueOnce({
      response: {
        status: 400,
        data: {
          fieldErrors: [
            { field: 'shippingName', message: 'Name contains invalid characters' },
            { field: 'shippingPhone', message: 'Invalid phone number format' },
            { field: 'shippingAddress', message: 'Shipping address is not deliverable' },
          ],
        },
      },
    });

    renderComponent();

    await waitFor(() => {
      expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Phone number/i), {
      target: { value: '+91 9876543210' },
    });
    fireEvent.change(screen.getByLabelText(/Street address/i), {
      target: { value: '123 Market Street' },
    });
    fireEvent.change(screen.getByLabelText(/City/i), {
      target: { value: 'Mumbai' },
    });
    fireEvent.change(screen.getByLabelText(/PIN code/i), {
      target: { value: '400001' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Place order/i }));

    await waitFor(() => {
      expect(screen.getByText('Name contains invalid characters')).toBeInTheDocument();
      expect(screen.getByText('Invalid phone number format')).toBeInTheDocument();
      expect(screen.getByText('Shipping address is not deliverable')).toBeInTheDocument();
    });
  });

  it('shows error banner on network error and keeps typed values', async () => {
    OrdersApi.placeOrder.mockRejectedValueOnce(new Error('Network error'));

    renderComponent();

    await waitFor(() => {
      expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Full name/i), {
      target: { value: 'Bob Builder' },
    });
    fireEvent.change(screen.getByLabelText(/Phone number/i), {
      target: { value: '+91 9876543210' },
    });
    fireEvent.change(screen.getByLabelText(/Street address/i), {
      target: { value: '123 Market Street' },
    });
    fireEvent.change(screen.getByLabelText(/City/i), {
      target: { value: 'Mumbai' },
    });
    fireEvent.change(screen.getByLabelText(/PIN code/i), {
      target: { value: '400001' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Place order/i }));

    await waitFor(() => {
      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent(
        'Cannot reach the server. Please check your connection and try again.'
      );
    });

    // Form retains typed values
    expect(screen.getByLabelText(/Full name/i)).toHaveValue('Bob Builder');
    expect(screen.getByLabelText(/Phone number/i)).toHaveValue('+91 9876543210');
    expect(screen.getByLabelText(/Street address/i)).toHaveValue('123 Market Street');
    expect(screen.getByLabelText(/City/i)).toHaveValue('Mumbai');
    expect(screen.getByLabelText(/PIN code/i)).toHaveValue('400001');
  });
});
