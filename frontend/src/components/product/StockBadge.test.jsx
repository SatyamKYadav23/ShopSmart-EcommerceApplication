import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import StockBadge from './StockBadge';

describe('StockBadge component', () => {
  it('renders "Out of stock" badge when stock is 0', () => {
    render(<StockBadge stock={0} />);
    const badge = screen.getByText('Out of stock');
    expect(badge).toBeInTheDocument();
  });

  it('renders "Only N left" badge when stock is between 1 and 5', () => {
    const { rerender } = render(<StockBadge stock={1} />);
    expect(screen.getByText('Only 1 left')).toBeInTheDocument();

    rerender(<StockBadge stock={5} />);
    expect(screen.getByText('Only 5 left')).toBeInTheDocument();
  });

  it('renders nothing when stock is greater than 5 or invalid', () => {
    const { container, rerender } = render(<StockBadge stock={6} />);
    expect(container.firstChild).toBeNull();

    rerender(<StockBadge stock={100} />);
    expect(container.firstChild).toBeNull();

    rerender(<StockBadge stock={null} />);
    expect(container.firstChild).toBeNull();
  });
});
