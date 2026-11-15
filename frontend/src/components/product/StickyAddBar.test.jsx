import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import StickyAddBar from './StickyAddBar';

describe('StickyAddBar component', () => {
  let observerCallback = null;
  const originalIntersectionObserver = window.IntersectionObserver;

  beforeEach(() => {
    observerCallback = null;
    class MockIntersectionObserver {
      constructor(callback) {
        observerCallback = callback;
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    }
    window.IntersectionObserver = MockIntersectionObserver;
  });

  afterEach(() => {
    window.IntersectionObserver = originalIntersectionObserver;
  });

  const mockProduct = {
    id: 1,
    name: 'Compact Travel Umbrella',
    price: 499,
    stock: 10,
  };

  it('renders nothing initially when target element is intersecting (in view)', () => {
    const dummyRef = { current: document.createElement('button') };
    const { container } = render(
      <StickyAddBar product={mockProduct} targetRef={dummyRef} />
    );

    // Initial state before observer callback: not visible
    expect(container.firstChild).toBeNull();

    // Trigger intersection as in-view
    act(() => {
      observerCallback?.([{ isIntersecting: true }]);
    });
    expect(container.firstChild).toBeNull();
  });

  it('appears when target element scrolls out of view and calls onAddToCart on click', () => {
    const dummyRef = { current: document.createElement('button') };
    const handleAddToCart = vi.fn();

    render(
      <StickyAddBar
        product={mockProduct}
        targetRef={dummyRef}
        onAddToCart={handleAddToCart}
        buttonText="Add to cart"
      />
    );

    // Trigger intersection as out of view
    act(() => {
      observerCallback?.([{ isIntersecting: false }]);
    });

    expect(screen.getByTestId('sticky-add-bar')).toBeInTheDocument();
    expect(screen.getByText('Compact Travel Umbrella')).toBeInTheDocument();
    expect(screen.getByText('₹499')).toBeInTheDocument();

    const addBtn = screen.getByRole('button', { name: 'Add to cart' });
    fireEvent.click(addBtn);
    expect(handleAddToCart).toHaveBeenCalledTimes(1);
  });
});
