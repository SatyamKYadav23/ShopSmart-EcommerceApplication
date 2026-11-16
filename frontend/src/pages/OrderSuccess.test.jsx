import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import OrderSuccess from './OrderSuccess';
import * as OrdersApi from '../api/orders';

vi.mock('../api/orders', () => ({
  getOrder: vi.fn(),
}));

describe('OrderSuccess page', () => {
  const mockOrder = {
    id: 101,
    status: 'PLACED',
    totalAmount: 3998,
    itemCount: 2,
    createdAt: '2026-11-16T08:30:00Z',
    paymentMethod: 'COD',
    shippingName: 'Alice Smith',
    shippingPhone: '+91 9876543210',
    shippingAddress: '42 Galaxy Way, Bengaluru - 560001',
    items: [
      {
        productId: 1,
        name: 'Wireless Mechanical Keyboard',
        imageUrl: 'https://images.example.com/keyboard.jpg',
        quantity: 1,
        unitPrice: 2999,
      },
      {
        productId: 2,
        name: 'Ergonomic Mousepad',
        imageUrl: null,
        quantity: 1,
        unitPrice: 999,
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  const renderComponent = ({ id = '101', state = null } = {}) => {
    return render(
      <MemoryRouter initialEntries={[{ pathname: `/orders/${id}/success`, state }]}>
        <Routes>
          <Route path="/orders/:id/success" element={<OrderSuccess />} />
          <Route path="/orders" element={<div>All Orders Page</div>} />
          <Route path="/orders/:id" element={<div>Single Order Page</div>} />
          <Route path="/products" element={<div>Products Page</div>} />
        </Routes>
      </MemoryRouter>
    );
  };

  it('renders from navigation state first and then updates from the API', async () => {
    const navOrder = {
      ...mockOrder,
      shippingName: 'Alice From Nav',
    };
    const apiOrder = {
      ...mockOrder,
      shippingName: 'Alice From API',
    };

    OrdersApi.getOrder.mockResolvedValueOnce(apiOrder);

    renderComponent({ id: '101', state: { order: navOrder } });

    // Initial render from navigation state
    expect(screen.getByText(/Alice From Nav/)).toBeInTheDocument();
    expect(screen.getByText(/Order #101/)).toBeInTheDocument();

    // After API resolves
    await waitFor(() => {
      expect(screen.getByText(/Alice From API/)).toBeInTheDocument();
    });
    expect(OrdersApi.getOrder).toHaveBeenCalledWith('101');
  });

  it('shows order number, items, total, payment label, and address', async () => {
    OrdersApi.getOrder.mockResolvedValueOnce(mockOrder);

    renderComponent({ id: '101' });

    await waitFor(() => {
      expect(screen.getByText(/Thank you! Your order is placed./i)).toBeInTheDocument();
    });

    // Order number and status
    expect(screen.getByText('Order #101')).toBeInTheDocument();
    expect(screen.getByTestId('order-status-badge')).toHaveTextContent('Placed');

    // Items
    expect(screen.getByText('Wireless Mechanical Keyboard')).toBeInTheDocument();
    expect(screen.getByText('Ergonomic Mousepad')).toBeInTheDocument();
    expect(screen.getByText(/Qty: 1 × ₹2,999/)).toBeInTheDocument();

    // Total and Payment
    expect(screen.getByText('Total amount')).toBeInTheDocument();
    expect(screen.getByText('₹3,998')).toBeInTheDocument();
    expect(screen.getByText('Cash on Delivery')).toBeInTheDocument();

    // Shipping address details
    expect(screen.getByText(/Alice Smith/)).toBeInTheDocument();
    expect(screen.getByText(/\(\+91 9876543210\)/)).toBeInTheDocument();
    expect(screen.getByText('42 Galaxy Way, Bengaluru - 560001')).toBeInTheDocument();
  });

  it('shows "Order not found" EmptyState for non-numeric id and for 404', async () => {
    // Non-numeric ID
    const { unmount } = renderComponent({ id: 'invalid-id' });
    expect(screen.getByText('Order not found')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /View all orders/i })).toHaveAttribute(
      'href',
      '/orders'
    );
    expect(OrdersApi.getOrder).not.toHaveBeenCalled();

    unmount();

    // 404 from API
    OrdersApi.getOrder.mockResolvedValueOnce(null); // won't be used since mockRejectedValueOnce
    OrdersApi.getOrder.mockReset();
    OrdersApi.getOrder.mockRejectedValueOnce({
      response: { status: 404, data: { message: 'Not found' } },
    });

    renderComponent({ id: '999' });

    await waitFor(() => {
      expect(screen.getByText('Order not found')).toBeInTheDocument();
    });
  });

  it('shows error state with Retry button on API failure', async () => {
    OrdersApi.getOrder.mockRejectedValueOnce(new Error('Network error'));

    renderComponent({ id: '101' });

    await waitFor(() => {
      expect(screen.getByText('Unable to load data')).toBeInTheDocument();
    });

    const retryBtn = screen.getByRole('button', { name: /Retry/i });
    expect(retryBtn).toBeInTheDocument();

    // Clicking retry calls API again
    OrdersApi.getOrder.mockResolvedValueOnce(mockOrder);
    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(screen.getByText(/Thank you! Your order is placed./i)).toBeInTheDocument();
    });
  });

  it('the two buttons link correctly to /orders/:id and /products', async () => {
    OrdersApi.getOrder.mockResolvedValueOnce(mockOrder);

    renderComponent({ id: '101' });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /View order/i })).toBeInTheDocument();
    });

    const viewOrderBtn = screen.getByRole('button', { name: /View order/i });
    const continueBtn = screen.getByRole('button', { name: /Continue shopping/i });

    expect(viewOrderBtn).toHaveAttribute('href', '/orders/101');
    expect(continueBtn).toHaveAttribute('href', '/products');
  });
});
