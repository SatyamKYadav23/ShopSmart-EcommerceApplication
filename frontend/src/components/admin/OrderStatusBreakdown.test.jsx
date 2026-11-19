import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import OrderStatusBreakdown from './OrderStatusBreakdown';

describe('OrderStatusBreakdown component', () => {
  it('renders counts, percentages, and links to /admin/orders?status=<STATUS>', () => {
    const counts = {
      PLACED: 10,
      SHIPPED: 20,
      DELIVERED: 60,
      CANCELLED: 10,
    }; // Total = 100

    render(
      <MemoryRouter>
        <OrderStatusBreakdown counts={counts} />
      </MemoryRouter>
    );

    // Percentages: 10% (Placed and Cancelled), 20% (Shipped), 60% (Delivered)
    const tenPercentElements = screen.getAllByText('10%');
    expect(tenPercentElements).toHaveLength(2);

    expect(screen.getByText('20%')).toBeInTheDocument();
    expect(screen.getByText('60%')).toBeInTheDocument();

    // Counts
    expect(screen.getByText('20')).toBeInTheDocument();
    expect(screen.getByText('60')).toBeInTheDocument();

    // Legend links
    const shippedLink = screen.getByRole('link', { name: /Shipped/i });
    expect(shippedLink).toHaveAttribute('href', '/admin/orders?status=SHIPPED');

    const placedLink = screen.getByRole('link', { name: /Placed/i });
    expect(placedLink).toHaveAttribute('href', '/admin/orders?status=PLACED');

    const deliveredLink = screen.getByRole('link', { name: /Delivered/i });
    expect(deliveredLink).toHaveAttribute('href', '/admin/orders?status=DELIVERED');

    const cancelledLink = screen.getByRole('link', { name: /Cancelled/i });
    expect(cancelledLink).toHaveAttribute('href', '/admin/orders?status=CANCELLED');
  });

  it('renders neutral "No orders yet" state when counts are empty or zero', () => {
    const zeroCounts = {
      PLACED: 0,
      SHIPPED: 0,
      DELIVERED: 0,
      CANCELLED: 0,
    };

    render(
      <MemoryRouter>
        <OrderStatusBreakdown counts={zeroCounts} />
      </MemoryRouter>
    );

    expect(screen.getByText('No orders yet')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
