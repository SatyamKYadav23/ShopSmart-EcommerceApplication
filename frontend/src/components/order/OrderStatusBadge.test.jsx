import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import OrderStatusBadge from './OrderStatusBadge';

describe('OrderStatusBadge component', () => {
  it('renders PLACED status with primary variant and text', () => {
    render(<OrderStatusBadge status="PLACED" />);
    const badge = screen.getByTestId('order-status-badge');
    expect(badge).toHaveTextContent('Placed');
    expect(badge.className).toContain('bg-indigo-50');
    expect(badge.className).toContain('text-indigo-700');
  });

  it('renders SHIPPED status with warning variant and text', () => {
    render(<OrderStatusBadge status="SHIPPED" />);
    const badge = screen.getByTestId('order-status-badge');
    expect(badge).toHaveTextContent('Shipped');
    expect(badge.className).toContain('bg-amber-50');
    expect(badge.className).toContain('text-amber-700');
  });

  it('renders DELIVERED status with success variant and text', () => {
    render(<OrderStatusBadge status="DELIVERED" />);
    const badge = screen.getByTestId('order-status-badge');
    expect(badge).toHaveTextContent('Delivered');
    expect(badge.className).toContain('bg-green-50');
    expect(badge.className).toContain('text-green-700');
  });

  it('renders CANCELLED status with danger (red-tinted) variant and text', () => {
    render(<OrderStatusBadge status="CANCELLED" />);
    const badge = screen.getByTestId('order-status-badge');
    expect(badge).toHaveTextContent('Cancelled');
    expect(badge.className).toContain('bg-red-50');
    expect(badge.className).toContain('text-red-700');
  });

  it('renders fallback for unknown status', () => {
    render(<OrderStatusBadge status="PENDING_REVIEW" />);
    const badge = screen.getByTestId('order-status-badge');
    expect(badge).toHaveTextContent('PENDING_REVIEW');
    expect(badge.className).toContain('bg-slate-100');
  });
});
