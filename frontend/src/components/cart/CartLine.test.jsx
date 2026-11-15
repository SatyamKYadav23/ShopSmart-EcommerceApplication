import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import CartLine from './CartLine';

describe('CartLine component', () => {
  const mockItem = {
    id: 1,
    quantity: 2,
    lineTotal: 3998,
    product: {
      id: 10,
      name: 'Noise Cancelling Headphones',
      price: 1999,
      brand: 'Sony',
      stock: 12,
      imageUrl: 'https://images.example.com/headphones.jpg',
    },
  };

  it('shows image, name, brand, unit price, and line total', () => {
    render(
      <MemoryRouter>
        <CartLine item={mockItem} onQuantityChange={vi.fn()} onRemove={vi.fn()} />
      </MemoryRouter>
    );

    const img = screen.getByRole('img', { name: 'Noise Cancelling Headphones' });
    expect(img).toHaveAttribute('src', 'https://images.example.com/headphones.jpg');

    const links = screen.getAllByRole('link', { name: 'Noise Cancelling Headphones' });
    expect(links[0]).toHaveAttribute('href', '/products/10');
    expect(links[1]).toHaveAttribute('href', '/products/10');

    expect(screen.getByText('Sony')).toBeInTheDocument();
    expect(screen.getByText('₹1,999')).toBeInTheDocument();
    expect(screen.getByText('₹3,998')).toBeInTheDocument();
  });

  it('sets the stepper max equal to product stock', () => {
    render(
      <MemoryRouter>
        <CartLine item={mockItem} onQuantityChange={vi.fn()} onRemove={vi.fn()} />
      </MemoryRouter>
    );

    const quantityInput = screen.getByRole('textbox', { name: 'Quantity' });
    expect(quantityInput).toHaveValue('2');

    const increaseBtn = screen.getByRole('button', { name: 'Increase quantity' });
    expect(increaseBtn).toBeEnabled();
  });

  it('displays red stock warning and marks the line invalid when quantity exceeds stock', () => {
    const invalidItem = {
      ...mockItem,
      quantity: 15,
      product: {
        ...mockItem.product,
        stock: 5,
      },
    };

    render(
      <MemoryRouter>
        <CartLine item={invalidItem} onQuantityChange={vi.fn()} onRemove={vi.fn()} />
      </MemoryRouter>
    );

    const warning = screen.getByRole('alert');
    expect(warning).toHaveTextContent('Only 5 available. Please reduce the quantity.');

    const lineCard = screen.getByTestId('cart-line');
    expect(lineCard).toHaveAttribute('data-invalid', 'true');
  });

  it('displays amber low-stock hint when stock is between 1 and 5 and quantity <= stock', () => {
    const lowStockItem = {
      ...mockItem,
      quantity: 3,
      product: {
        ...mockItem.product,
        stock: 4,
      },
    };

    render(
      <MemoryRouter>
        <CartLine item={lowStockItem} onQuantityChange={vi.fn()} onRemove={vi.fn()} />
      </MemoryRouter>
    );

    expect(screen.getByText('Only 4 left')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('renders remove button with accessible aria-label and triggers onRemove callback', () => {
    const handleRemove = vi.fn();
    render(
      <MemoryRouter>
        <CartLine item={mockItem} onQuantityChange={vi.fn()} onRemove={handleRemove} />
      </MemoryRouter>
    );

    const removeBtn = screen.getByRole('button', {
      name: 'Remove Noise Cancelling Headphones from cart',
    });
    expect(removeBtn).toBeInTheDocument();

    fireEvent.click(removeBtn);
    expect(handleRemove).toHaveBeenCalledWith(1);
  });

  it('disables stepper and remove button while pending', () => {
    render(
      <MemoryRouter>
        <CartLine
          item={mockItem}
          pending={true}
          onQuantityChange={vi.fn()}
          onRemove={vi.fn()}
        />
      </MemoryRouter>
    );

    const quantityInput = screen.getByRole('textbox', { name: 'Quantity' });
    expect(quantityInput).toBeDisabled();

    const removeBtn = screen.getByRole('button', {
      name: 'Remove Noise Cancelling Headphones from cart',
    });
    expect(removeBtn).toBeDisabled();
  });

  it('calls onQuantityChange when quantity stepper is adjusted', () => {
    const handleQuantityChange = vi.fn();
    render(
      <MemoryRouter>
        <CartLine
          item={mockItem}
          onQuantityChange={handleQuantityChange}
          onRemove={vi.fn()}
        />
      </MemoryRouter>
    );

    const increaseBtn = screen.getByRole('button', { name: 'Increase quantity' });
    fireEvent.click(increaseBtn);

    expect(handleQuantityChange).toHaveBeenCalledWith(1, 3);
  });
});
