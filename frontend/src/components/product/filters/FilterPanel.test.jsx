import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import FilterPanel from './FilterPanel';
import ActiveFilters from './ActiveFilters';
import * as productsApi from '../../../api/products';
import * as useCategoriesModule from '../../../hooks/useCategories';

vi.mock('../../../api/products', () => ({
  getBrands: vi.fn(),
}));

vi.mock('../../../hooks/useCategories', () => ({
  default: vi.fn(),
}));

describe('FilterPanel component', () => {
  const mockCategories = [
    { id: 1, name: 'Electronics', productCount: 45 },
    { id: 2, name: 'Books', productCount: 12 },
  ];

  const mockBrands = [
    'Apple', 'Samsung', 'Sony', 'Bose', 'LG', 'Dell', 'HP', 'Lenovo', 'Asus', 'Acer'
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    useCategoriesModule.default.mockReturnValue({
      categories: mockCategories,
      loading: false,
    });
    productsApi.getBrands.mockResolvedValue(mockBrands);
  });

  it('renders category options and calls onChange when category is changed', () => {
    const onChange = vi.fn();
    render(<FilterPanel filters={{}} onChange={onChange} />);

    expect(screen.getByText('All categories')).toBeInTheDocument();
    expect(screen.getByText('Electronics')).toBeInTheDocument();
    expect(screen.getByText('Books')).toBeInTheDocument();

    const booksRadio = screen.getByRole('radio', { name: /Books/i });
    fireEvent.click(booksRadio);

    expect(onChange).toHaveBeenCalledWith({ categoryId: '2' });
  });

  it('renders brands capped at 8 and expands on "Show all"', async () => {
    render(<FilterPanel filters={{ categoryId: '1' }} onChange={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Apple')).toBeInTheDocument();
      expect(screen.getByText('Lenovo')).toBeInTheDocument(); // 8th brand
    });

    expect(screen.queryByText('Asus')).not.toBeInTheDocument(); // 9th brand
    expect(screen.getByText('Show all (10)')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Show all (10)'));

    expect(screen.getByText('Asus')).toBeInTheDocument();
    expect(screen.getByText('Acer')).toBeInTheDocument();
    expect(screen.getByText('Show less')).toBeInTheDocument();
  });

  it('clears selected brand if not present in the new category brand list', async () => {
    const onChange = vi.fn();
    productsApi.getBrands.mockResolvedValue(['Puma', 'Nike']);

    render(
      <FilterPanel
        filters={{ categoryId: '2', brand: 'Sony' }}
        onChange={onChange}
      />
    );

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith({ brand: '' });
    });
  });

  it('validates price inputs: displays inline error when min > max and does not call onChange', () => {
    const onChange = vi.fn();
    render(<FilterPanel filters={{}} onChange={onChange} />);

    const minInput = screen.getByLabelText('Minimum price');
    const maxInput = screen.getByLabelText('Maximum price');
    const applyBtn = screen.getByRole('button', { name: 'Apply' });

    fireEvent.change(minInput, { target: { value: '1000' } });
    fireEvent.change(maxInput, { target: { value: '500' } });
    fireEvent.click(applyBtn);

    expect(screen.getByRole('alert')).toHaveTextContent('Min price cannot be greater than max price');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('calls onChange with valid price range when Apply is clicked', () => {
    const onChange = vi.fn();
    render(<FilterPanel filters={{}} onChange={onChange} />);

    const minInput = screen.getByLabelText('Minimum price');
    const maxInput = screen.getByLabelText('Maximum price');
    const applyBtn = screen.getByRole('button', { name: 'Apply' });

    fireEvent.change(minInput, { target: { value: '500' } });
    fireEvent.change(maxInput, { target: { value: '2000' } });
    fireEvent.click(applyBtn);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(onChange).toHaveBeenCalledWith({
      minPrice: '500',
      maxPrice: '2000',
    });
  });

  it('updates price range when a preset chip is clicked', () => {
    const onChange = vi.fn();
    render(<FilterPanel filters={{}} onChange={onChange} />);

    const presetBtn = screen.getByRole('button', { name: 'Under ₹500' });
    fireEvent.click(presetBtn);

    expect(onChange).toHaveBeenCalledWith({
      minPrice: '',
      maxPrice: '500',
    });
  });

  it('calls onChange when a customer rating option is selected', () => {
    const onChange = vi.fn();
    render(<FilterPanel filters={{}} onChange={onChange} />);

    const fourStarsRadio = screen.getByRole('radio', { name: /4★ & up/i });
    fireEvent.click(fourStarsRadio);

    expect(onChange).toHaveBeenCalledWith({ minRating: '4' });
  });

  it('calls onClearAll when "Clear all" button in header is clicked', () => {
    const onClearAll = vi.fn();
    render(<FilterPanel filters={{ categoryId: '1' }} onClearAll={onClearAll} />);

    const clearBtn = screen.getByRole('button', { name: /^Clear all$/i });
    fireEvent.click(clearBtn);

    expect(onClearAll).toHaveBeenCalledTimes(1);
  });
});

describe('ActiveFilters component', () => {
  it('renders chips for active filters and handles remove and clear all', () => {
    const onRemove = vi.fn();
    const onClearAll = vi.fn();

    render(
      <ActiveFilters
        filters={{
          q: 'shoes',
          categoryId: '1',
          brand: 'Nike',
          minPrice: '1000',
          maxPrice: '5000',
          minRating: '4',
        }}
        categoryName="Footwear"
        onRemove={onRemove}
        onClearAll={onClearAll}
      />
    );

    expect(screen.getByText('Search: "shoes"')).toBeInTheDocument();
    expect(screen.getByText('Category: Footwear')).toBeInTheDocument();
    expect(screen.getByText('Brand: Nike')).toBeInTheDocument();
    expect(screen.getByText(/Price: ₹1,000 – ₹5,000/)).toBeInTheDocument();
    expect(screen.getByText('4★ & up')).toBeInTheDocument();

    // Click remove on search chip
    const removeSearchBtn = screen.getByRole('button', { name: 'Remove filter Search: "shoes"' });
    fireEvent.click(removeSearchBtn);
    expect(onRemove).toHaveBeenCalledWith('q');

    // Click clear all
    const clearAllBtn = screen.getByRole('button', { name: 'Clear all' });
    fireEvent.click(clearAllBtn);
    expect(onClearAll).toHaveBeenCalledTimes(1);
  });

  it('renders nothing when no filters are active', () => {
    const { container } = render(<ActiveFilters filters={{}} />);
    expect(container.firstChild).toBeNull();
  });
});
