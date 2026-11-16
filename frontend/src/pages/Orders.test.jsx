import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Orders from './Orders';
import * as OrdersApi from '../api/orders';

vi.mock('../api/orders', () => ({
  getOrders: vi.fn(),
}));

describe('Orders page', () => {
  const mockOrdersResponse = {
    content: [
      {
        id: 101,
        status: 'PLACED',
        totalAmount: 2999,
        itemCount: 2,
        createdAt: '2026-11-16T10:00:00Z',
      },
      {
        id: 102,
        status: 'DELIVERED',
        totalAmount: 1499,
        itemCount: 1,
        createdAt: '2026-11-15T09:30:00Z',
      },
    ],
    page: 0,
    size: 10,
    totalElements: 2,
    totalPages: 1,
    last: true,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  const renderComponent = (initialEntry = '/orders') => {
    return render(
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/:id" element={<div>Order Detail</div>} />
          <Route path="/products" element={<div>Products Page</div>} />
        </Routes>
      </MemoryRouter>
    );
  };

  it('renders order cards with status badges', async () => {
    OrdersApi.getOrders.mockResolvedValueOnce(mockOrdersResponse);

    renderComponent();

    await waitFor(() => {
      expect(screen.getByText('Order #101')).toBeInTheDocument();
    });

    expect(screen.getByText('Order #102')).toBeInTheDocument();
    expect(screen.getByText('2 items')).toBeInTheDocument();
    expect(screen.getByText('1 item')).toBeInTheDocument();
    expect(screen.getByText('₹2,999')).toBeInTheDocument();
    expect(screen.getByText('₹1,499')).toBeInTheDocument();

    const badges = screen.getAllByTestId('order-status-badge');
    expect(badges[0]).toHaveTextContent('Placed');
    expect(badges[1]).toHaveTextContent('Delivered');
  });

  it('requests API page 1 when page 2 is in the URL', async () => {
    OrdersApi.getOrders.mockResolvedValueOnce({
      content: [
        {
          id: 103,
          status: 'SHIPPED',
          totalAmount: 999,
          itemCount: 1,
          createdAt: '2026-11-14T08:00:00Z',
        },
      ],
      page: 1,
      size: 10,
      totalElements: 12,
      totalPages: 2,
      last: true,
    });

    renderComponent('/orders?page=2');

    await waitFor(() => {
      expect(OrdersApi.getOrders).toHaveBeenCalledWith(1, 10);
      expect(screen.getByText('Order #103')).toBeInTheDocument();
    });
  });

  it('renders skeleton cards while loading', () => {
    OrdersApi.getOrders.mockReturnValueOnce(new Promise(() => {}));

    renderComponent();

    const busyContainer = document.querySelector('[aria-busy="true"]');
    expect(busyContainer).toBeInTheDocument();
  });

  it('renders empty state when user has no orders', async () => {
    OrdersApi.getOrders.mockResolvedValueOnce({
      content: [],
      page: 0,
      size: 10,
      totalElements: 0,
      totalPages: 0,
      last: true,
    });

    renderComponent();

    await waitFor(() => {
      expect(screen.getByText('No orders yet')).toBeInTheDocument();
    });

    const cta = screen.getByRole('button', { name: /Start shopping/i });
    expect(cta).toHaveAttribute('href', '/products');
  });

  it('renders error state with Retry button on API failure', async () => {
    OrdersApi.getOrders.mockRejectedValueOnce(new Error('Network error'));

    renderComponent();

    await waitFor(() => {
      expect(screen.getByText('Unable to load data')).toBeInTheDocument();
    });

    const retryBtn = screen.getByRole('button', { name: /Retry/i });
    expect(retryBtn).toBeInTheDocument();

    OrdersApi.getOrders.mockResolvedValueOnce(mockOrdersResponse);
    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(screen.getByText('Order #101')).toBeInTheDocument();
    });
  });
});
