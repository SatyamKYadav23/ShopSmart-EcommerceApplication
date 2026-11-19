import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import TopProductsList from './TopProductsList';

describe('TopProductsList component', () => {
  const mockProducts = [
    {
      productId: 101,
      name: 'Wireless Noise-Cancelling Headphones',
      imageUrl: 'https://example.com/headphones.jpg',
      purchaseCount: 42,
    },
    {
      productId: 102,
      name: 'Ergonomic Mechanical Keyboard',
      imageUrl: 'https://example.com/keyboard.jpg',
      purchaseCount: 28,
    },
  ];

  it('renders product rows with units sold and edit links', () => {
    render(
      <MemoryRouter>
        <TopProductsList products={mockProducts} />
      </MemoryRouter>
    );

    expect(screen.getByText('Wireless Noise-Cancelling Headphones')).toBeInTheDocument();
    expect(screen.getByText('42 sold')).toBeInTheDocument();

    expect(screen.getByText('Ergonomic Mechanical Keyboard')).toBeInTheDocument();
    expect(screen.getByText('28 sold')).toBeInTheDocument();

    const links = screen.getAllByRole('link');
    expect(links[0]).toHaveAttribute('href', '/admin/products/101/edit');
    expect(links[1]).toHaveAttribute('href', '/admin/products/102/edit');
  });

  it('renders empty state "No sales yet" when products array is empty', () => {
    render(
      <MemoryRouter>
        <TopProductsList products={[]} />
      </MemoryRouter>
    );

    expect(screen.getByText('No sales yet')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
