import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import OrderCard from './OrderCard';

describe('OrderCard component', () => {
  const mockOrder = {
    id: 101,
    status: 'PLACED',
    totalAmount: 4999,
    itemCount: 3,
    createdAt: '2026-11-16T10:00:00Z',
  };

  it('renders order number, placed date, status badge, item count, total, and link', () => {
    render(
      <MemoryRouter>
        <OrderCard order={mockOrder} />
      </MemoryRouter>
    );

    expect(screen.getByText('Order #101')).toBeInTheDocument();
    expect(screen.getByText(/Placed on/i)).toBeInTheDocument();
    expect(screen.getByTestId('order-status-badge')).toHaveTextContent('Placed');
    expect(screen.getByText('3 items')).toBeInTheDocument();
    expect(screen.getByText('₹4,999')).toBeInTheDocument();

    const link = screen.getByRole('link', { name: /View details/i });
    expect(link).toHaveAttribute('href', '/orders/101');
  });

  it('handles 1 item with singular label', () => {
    render(
      <MemoryRouter>
        <OrderCard order={{ ...mockOrder, itemCount: 1 }} />
      </MemoryRouter>
    );
    expect(screen.getByText('1 item')).toBeInTheDocument();
  });
});
