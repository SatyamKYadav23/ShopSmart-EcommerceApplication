import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import OrderDetail from './OrderDetail';
import * as OrdersApi from '../api/orders';
import * as ToastModule from '../components/ui/Toast';

vi.mock('../api/orders', () => ({
  getOrder: vi.fn(),
  cancelOrder: vi.fn(),
}));

vi.mock('../components/ui/Toast', () => ({
  useToast: vi.fn(),
}));

describe('OrderDetail page', () => {
  let mockToast;

  const mockOrderPlaced = {
    id: 101,
    status: 'PLACED',
    totalAmount: 3998,
    itemCount: 2,
    createdAt: '2026-11-16T10:00:00Z',
    paymentMethod: 'COD',
    shippingName: 'Alice Smith',
    shippingPhone: '+91 9876543210',
    shippingAddress: '42 Galaxy Way, Bengaluru - 560001',
    items: [
      {
        productId: 1,
        name: 'Wireless Keyboard',
        imageUrl: 'https://images.example.com/keyboard.jpg',
        quantity: 1,
        unitPrice: 2999,
      },
      {
        productId: 2,
        name: 'Mousepad',
        imageUrl: null,
        quantity: 1,
        unitPrice: 999,
      },
    ],
  };

  const mockOrderShipped = {
    ...mockOrderPlaced,
    status: 'SHIPPED',
  };

  beforeEach(() => {
    vi.clearAllMocks();

    mockToast = {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
    };
    ToastModule.useToast.mockReturnValue(mockToast);
  });

  const renderComponent = (id = '101') => {
    return render(
      <MemoryRouter initialEntries={[`/orders/${id}`]}>
        <Routes>
          <Route path="/orders/:id" element={<OrderDetail />} />
          <Route path="/orders" element={<div>All Orders</div>} />
          <Route path="/products/:id" element={<div>Product Detail</div>} />
        </Routes>
      </MemoryRouter>
    );
  };

  it('renders items with line totals, summary, shipping, payment label, and timeline', async () => {
    OrdersApi.getOrder.mockResolvedValueOnce(mockOrderPlaced);

    renderComponent('101');

    await waitFor(() => {
      expect(screen.getByText('Order #101')).toBeInTheDocument();
    });

    // Timeline present with Placed highlighted
    const timeline = screen.getByLabelText('Order status timeline');
    expect(within(timeline).getByText('Placed').closest('li')).toHaveAttribute('aria-current', 'step');

    // Items and line totals
    expect(screen.getByText('Wireless Keyboard')).toBeInTheDocument();
    expect(screen.getByText('Mousepad')).toBeInTheDocument();
    expect(screen.getByText(/Qty: 1 × ₹2,999/)).toBeInTheDocument();
    expect(screen.getByText(/Qty: 1 × ₹999/)).toBeInTheDocument();
    expect(screen.getByText('₹2,999')).toBeInTheDocument();
    expect(screen.getByText('₹999')).toBeInTheDocument();

    // Summary
    expect(screen.getByText('Free')).toBeInTheDocument();
    expect(screen.getAllByText('₹3,998').length).toBeGreaterThanOrEqual(1);

    // Shipping & Payment
    expect(screen.getByText(/Alice Smith/)).toBeInTheDocument();
    expect(screen.getByText(/\(\+91 9876543210\)/)).toBeInTheDocument();
    expect(screen.getByText('42 Galaxy Way, Bengaluru - 560001')).toBeInTheDocument();
    expect(screen.getByText('Cash on Delivery')).toBeInTheDocument();
  });

  it('shows Cancel button only for PLACED status', async () => {
    OrdersApi.getOrder.mockResolvedValueOnce(mockOrderShipped);

    renderComponent('101');

    await waitFor(() => {
      expect(screen.getByText('Order #101')).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: /Cancel order/i })).not.toBeInTheDocument();
  });

  it('opens confirmation modal and keeping order does not call cancelOrder', async () => {
    OrdersApi.getOrder.mockResolvedValueOnce(mockOrderPlaced);

    renderComponent('101');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Cancel order/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Cancel order/i }));

    expect(screen.getByText('Cancel this order?')).toBeInTheDocument();
    expect(screen.getByText(/Items will go back into stock/)).toBeInTheDocument();

    // Click "Keep order"
    fireEvent.click(screen.getByRole('button', { name: /Keep order/i }));

    expect(OrdersApi.cancelOrder).not.toHaveBeenCalled();
    expect(screen.queryByText(/Items will go back into stock/)).not.toBeInTheDocument();
  });

  it('successful cancel calls cancelOrder, shows toast and updates page to CANCELLED', async () => {
    OrdersApi.getOrder.mockResolvedValueOnce(mockOrderPlaced);
    OrdersApi.cancelOrder.mockResolvedValueOnce({
      ...mockOrderPlaced,
      status: 'CANCELLED',
    });

    renderComponent('101');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Cancel order/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Cancel order/i }));

    // Find the modal's confirm cancel button (last Cancel order button)
    const cancelButtons = screen.getAllByRole('button', { name: /Cancel order/i });
    const confirmBtn = cancelButtons[cancelButtons.length - 1];
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(OrdersApi.cancelOrder).toHaveBeenCalledWith(101);
      expect(mockToast.success).toHaveBeenCalledWith('Order cancelled');
    });

    // Cancel order button is gone
    expect(screen.queryByRole('button', { name: /Cancel order/i })).not.toBeInTheDocument();
    // Timeline shows Cancelled
    const timeline = screen.getByLabelText('Order status timeline');
    expect(within(timeline).getByText('Cancelled')).toBeInTheDocument();
  });

  it('handles 409 conflict during cancel by showing error toast and refetching order', async () => {
    OrdersApi.getOrder.mockResolvedValueOnce(mockOrderPlaced);
    OrdersApi.cancelOrder.mockRejectedValueOnce({
      response: {
        status: 409,
        data: { message: 'Order can no longer be cancelled' },
      },
    });

    // Refetch returns SHIPPED
    OrdersApi.getOrder.mockResolvedValueOnce(mockOrderShipped);

    renderComponent('101');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Cancel order/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Cancel order/i }));

    const cancelButtons = screen.getAllByRole('button', { name: /Cancel order/i });
    const confirmBtn = cancelButtons[cancelButtons.length - 1];
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith('Order can no longer be cancelled');
      expect(OrdersApi.getOrder).toHaveBeenCalledTimes(2);
    });

    // Screen now shows Shipped
    await waitFor(() => {
      expect(screen.getByTestId('order-status-badge')).toHaveTextContent('Shipped');
    });
  });

  it('guards against double click on confirm cancel', async () => {
    OrdersApi.getOrder.mockResolvedValueOnce(mockOrderPlaced);

    let resolveCancel;
    OrdersApi.cancelOrder.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveCancel = resolve;
      })
    );

    renderComponent('101');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Cancel order/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Cancel order/i }));

    const cancelButtons = screen.getAllByRole('button', { name: /Cancel order/i });
    const confirmBtn = cancelButtons[cancelButtons.length - 1];

    // Double click rapidly
    fireEvent.click(confirmBtn);
    fireEvent.click(confirmBtn);

    expect(OrdersApi.cancelOrder).toHaveBeenCalledTimes(1);

    resolveCancel({ ...mockOrderPlaced, status: 'CANCELLED' });
    await waitFor(() => {
      expect(mockToast.success).toHaveBeenCalledWith('Order cancelled');
    });
  });

  it('shows "Order not found" for 404 and for non-numeric id', async () => {
    // Non-numeric ID
    const { unmount } = renderComponent('abc');
    expect(screen.getByText('Order not found')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /View all orders/i })).toHaveAttribute(
      'href',
      '/orders'
    );
    expect(OrdersApi.getOrder).not.toHaveBeenCalled();

    unmount();

    // 404 from API
    OrdersApi.getOrder.mockRejectedValueOnce({
      response: { status: 404, data: { message: 'Not found' } },
    });

    renderComponent('999');

    await waitFor(() => {
      expect(screen.getByText('Order not found')).toBeInTheDocument();
    });
  });

  it('shows error state with Retry on network error', async () => {
    OrdersApi.getOrder.mockRejectedValueOnce(new Error('Network error'));

    renderComponent('101');

    await waitFor(() => {
      expect(screen.getByText('Unable to load data')).toBeInTheDocument();
    });

    const retryBtn = screen.getByRole('button', { name: /Retry/i });
    expect(retryBtn).toBeInTheDocument();

    OrdersApi.getOrder.mockResolvedValueOnce(mockOrderPlaced);
    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(screen.getByText('Order #101')).toBeInTheDocument();
    });
  });
});
