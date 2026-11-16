import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import OrderTimeline from './OrderTimeline';

describe('OrderTimeline component', () => {
  it('highlights Placed step with aria-current="step" when status is PLACED', () => {
    render(<OrderTimeline status="PLACED" />);
    const placedStep = screen.getByText('Placed').closest('li');
    expect(placedStep).toHaveAttribute('aria-current', 'step');

    const shippedStep = screen.getByText('Shipped').closest('li');
    expect(shippedStep).not.toHaveAttribute('aria-current');
  });

  it('highlights Shipped step with aria-current="step" when status is SHIPPED', () => {
    render(<OrderTimeline status="SHIPPED" />);
    const shippedStep = screen.getByText('Shipped').closest('li');
    expect(shippedStep).toHaveAttribute('aria-current', 'step');

    const placedStep = screen.getByText('Placed').closest('li');
    expect(placedStep).not.toHaveAttribute('aria-current');
  });

  it('highlights Delivered step with aria-current="step" when status is DELIVERED', () => {
    render(<OrderTimeline status="DELIVERED" />);
    const deliveredStep = screen.getByText('Delivered').closest('li');
    expect(deliveredStep).toHaveAttribute('aria-current', 'step');
  });

  it('shows single red Cancelled state with aria-current="step" when status is CANCELLED', () => {
    render(<OrderTimeline status="CANCELLED" />);
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    const cancelledStep = screen.getByText('Cancelled').closest('li');
    expect(cancelledStep).toHaveAttribute('aria-current', 'step');
    expect(screen.queryByText('Placed')).not.toBeInTheDocument();
    expect(screen.queryByText('Shipped')).not.toBeInTheDocument();
  });
});
