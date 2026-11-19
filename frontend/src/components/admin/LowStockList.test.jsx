import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import LowStockList from './LowStockList';

describe('LowStockList component', () => {
  const mockLowStock = [
    {
      productId: 201,
      name: 'Ceramic Coffee Mug',
      imageUrl: 'https://example.com/mug.jpg',
      stock: 0,
    },
    {
      productId: 202,
      name: 'Stainless Steel Water Bottle',
      imageUrl: 'https://example.com/bottle.jpg',
      stock: 3,
    },
  ];

  it('renders product rows, edit links, and badges (red for 0, amber otherwise)', () => {
    render(
      <MemoryRouter>
        <LowStockList products={mockLowStock} />
      </MemoryRouter>
    );

    expect(screen.getByText('Ceramic Coffee Mug')).toBeInTheDocument();
    expect(screen.getByText('Stainless Steel Water Bottle')).toBeInTheDocument();

    const links = screen.getAllByRole('link');
    expect(links[0]).toHaveAttribute('href', '/admin/products/201/edit');
    expect(links[1]).toHaveAttribute('href', '/admin/products/202/edit');

    // Badge for 0 stock: red (variant danger)
    const zeroBadge = screen.getByText('0 in stock');
    expect(zeroBadge).toBeInTheDocument();
    expect(zeroBadge.className).toContain('bg-red-50');

    // Badge for 3 stock: amber (variant warning)
    const amberBadge = screen.getByText('3 left');
    expect(amberBadge).toBeInTheDocument();
    expect(amberBadge.className).toContain('bg-amber-50');
  });

  it('renders empty state "Nothing is running low" when list is empty', () => {
    render(
      <MemoryRouter>
        <LowStockList products={[]} />
      </MemoryRouter>
    );

    expect(screen.getByText('Nothing is running low')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
