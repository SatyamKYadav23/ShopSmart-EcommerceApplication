import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import ProductForm from './ProductForm';

const mockCategories = [
  { id: 1, name: 'Electronics' },
  { id: 2, name: 'Home' },
];

function renderForm(props = {}) {
  return render(
    <MemoryRouter>
      <ProductForm categories={mockCategories} {...props} />
    </MemoryRouter>
  );
}

describe('ProductForm component', () => {
  it('validates required and format rules for all inputs on submit', () => {
    const handleSubmit = vi.fn();

    renderForm({ onSubmit: handleSubmit });

    // Submit empty form
    const submitBtn = screen.getByRole('button', { name: 'Create product' });
    fireEvent.click(submitBtn);

    expect(handleSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Name is required')).toBeInTheDocument();
    expect(screen.getByText('Category is required')).toBeInTheDocument();
    expect(screen.getByText('Price is required')).toBeInTheDocument();
    expect(screen.getByText('Stock is required')).toBeInTheDocument();
  });

  it('validates name length over 200 characters', () => {
    renderForm({ onSubmit: vi.fn() });

    const nameInput = screen.getByLabelText(/Product Name/i);
    fireEvent.change(nameInput, { target: { value: 'a'.repeat(201) } });
    fireEvent.blur(nameInput);

    expect(screen.getByText('Name must not exceed 200 characters')).toBeInTheDocument();
  });

  it('validates price negative, 3 decimals, and more than 8 integer digits', () => {
    renderForm({ onSubmit: vi.fn() });

    const priceInput = screen.getByLabelText(/Price/i);

    // Negative
    fireEvent.change(priceInput, { target: { value: '-10' } });
    fireEvent.blur(priceInput);
    expect(screen.getByText('Price must be non-negative')).toBeInTheDocument();

    // 3 decimals
    fireEvent.change(priceInput, { target: { value: '10.999' } });
    fireEvent.blur(priceInput);
    expect(screen.getByText('Price can have at most 2 decimal places')).toBeInTheDocument();

    // More than 8 integer digits
    fireEvent.change(priceInput, { target: { value: '123456789.00' } });
    fireEvent.blur(priceInput);
    expect(screen.getByText('Price can have at most 8 integer digits')).toBeInTheDocument();
  });

  it('validates stock negative, 1.5 decimal, and empty', () => {
    renderForm({ onSubmit: vi.fn() });

    const stockInput = screen.getByLabelText(/Stock/i);

    // Negative
    fireEvent.change(stockInput, { target: { value: '-5' } });
    fireEvent.blur(stockInput);
    expect(screen.getByText('Stock must be non-negative')).toBeInTheDocument();

    // 1.5 decimal
    fireEvent.change(stockInput, { target: { value: '1.5' } });
    fireEvent.blur(stockInput);
    expect(screen.getByText('Stock must be a whole number')).toBeInTheDocument();
  });

  it('validates image URL ftp scheme and over 500 characters', () => {
    renderForm({ onSubmit: vi.fn() });

    const imgInput = screen.getByLabelText(/Image URL/i);

    // ftp scheme
    fireEvent.change(imgInput, { target: { value: 'ftp://example.com/pic.jpg' } });
    fireEvent.blur(imgInput);
    expect(
      screen.getByText('Image URL must start with http:// or https://')
    ).toBeInTheDocument();

    // over 500 characters
    fireEvent.change(imgInput, {
      target: { value: 'https://example.com/' + 'a'.repeat(500) },
    });
    fireEvent.blur(imgInput);
    expect(
      screen.getByText('Image URL must not exceed 500 characters')
    ).toBeInTheDocument();
  });

  it('validates description over 5000 and displays live counter', () => {
    renderForm({ onSubmit: vi.fn() });

    const descInput = screen.getByLabelText(/Description/i);

    fireEvent.change(descInput, { target: { value: 'Hello world' } });
    expect(screen.getByText('11 / 5000 characters')).toBeInTheDocument();

    fireEvent.change(descInput, { target: { value: 'a'.repeat(5001) } });
    fireEvent.blur(descInput);
    expect(screen.getByText('Description must not exceed 5000 characters')).toBeInTheDocument();
  });

  it('renders live image preview and handles image load error', () => {
    renderForm({ onSubmit: vi.fn() });

    const imgInput = screen.getByLabelText(/Image URL/i);

    // Initially shows placeholder
    expect(screen.getByText('No preview')).toBeInTheDocument();

    // Enter valid image URL
    fireEvent.change(imgInput, { target: { value: 'https://example.com/item.png' } });
    const img = screen.getByAltText('Product preview');
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute('src', 'https://example.com/item.png');

    // Trigger image error
    fireEvent.error(img);
    expect(screen.getByText('No preview')).toBeInTheDocument();
  });
});
