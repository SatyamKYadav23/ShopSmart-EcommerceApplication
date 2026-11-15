import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import Breadcrumbs from './Breadcrumbs';

describe('Breadcrumbs component', () => {
  it('renders nothing when items array is empty or not provided', () => {
    const { container } = render(<Breadcrumbs items={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders nav element with aria-label="Breadcrumb" and an ordered list', () => {
    const items = [
      { label: 'Home', to: '/' },
      { label: 'Electronics', to: '/products?categoryId=1' },
      { label: 'Headphones' },
    ];

    render(
      <MemoryRouter>
        <Breadcrumbs items={items} />
      </MemoryRouter>
    );

    const nav = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(nav).toBeInTheDocument();

    const list = screen.getByRole('list');
    expect(list).toBeInTheDocument();
  });

  it('renders links for preceding items and aria-current="page" on the last item', () => {
    const items = [
      { label: 'Home', to: '/' },
      { label: 'Electronics', to: '/products?categoryId=1' },
      { label: 'Wireless Earbuds' },
    ];

    render(
      <MemoryRouter>
        <Breadcrumbs items={items} />
      </MemoryRouter>
    );

    const homeLink = screen.getByRole('link', { name: 'Home' });
    expect(homeLink).toHaveAttribute('href', '/');

    const catLink = screen.getByRole('link', { name: 'Electronics' });
    expect(catLink).toHaveAttribute('href', '/products?categoryId=1');

    const currentItem = screen.getByText('Wireless Earbuds');
    expect(currentItem).toHaveAttribute('aria-current', 'page');
    expect(currentItem.tagName).toBe('SPAN');
  });
});
