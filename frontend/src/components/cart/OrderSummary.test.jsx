import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import OrderSummary from './OrderSummary';

describe('OrderSummary component', () => {
  const mockItems = [
    {
      id: 1,
      quantity: 2,
      lineTotal: 1000,
      product: {
        id: 10,
        name: 'Wireless Mouse',
        imageUrl: 'https://images.example.com/mouse.jpg',
      },
    },
    {
      id: 2,
      quantity: 1,
      lineTotal: 1500,
      product: {
        id: 11,
        name: 'Keyboard',
      },
    },
  ];

  it('shows subtotal with the pluralized item count, "Free" delivery, and bold total', () => {
    render(
      <OrderSummary subtotal={2500} itemCount={3}>
        <button type="button">Checkout</button>
      </OrderSummary>
    );

    expect(screen.getByText('Order summary')).toBeInTheDocument();
    expect(screen.getByText('Subtotal (3 items)')).toBeInTheDocument();
    expect(screen.getByText('Free')).toBeInTheDocument();
    expect(screen.getAllByText('₹2,500').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeInTheDocument();
  });

  it('handles single item count pluralization correctly', () => {
    render(
      <OrderSummary subtotal={499} itemCount={1} />
    );

    expect(screen.getByText('Subtotal (1 item)')).toBeInTheDocument();
    expect(screen.getAllByText('₹499').length).toBeGreaterThanOrEqual(1);
  });

  it('renders compact item list when showItems is true', () => {
    render(
      <OrderSummary
        items={mockItems}
        subtotal={2500}
        itemCount={3}
        showItems={true}
      />
    );

    expect(screen.getByText('Wireless Mouse')).toBeInTheDocument();
    expect(screen.getByText('Qty: 2')).toBeInTheDocument();
    expect(screen.getByText('₹1,000')).toBeInTheDocument();

    expect(screen.getByText('Keyboard')).toBeInTheDocument();
    expect(screen.getByText('Qty: 1')).toBeInTheDocument();
    expect(screen.getByText('₹1,500')).toBeInTheDocument();
  });
});
