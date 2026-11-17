import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Hero from './Hero';
import * as AuthContextModule from '../../context/AuthContext';

vi.mock('../../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

describe('Hero component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders guest content and links when not authenticated', () => {
    AuthContextModule.useAuth.mockReturnValue({
      isAuthenticated: false,
      user: null,
    });

    render(
      <MemoryRouter>
        <Hero />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Shopping that knows you.' })).toBeInTheDocument();
    expect(
      screen.getByText('Discover products picked for you, with honest reviews and easy returns.')
    ).toBeInTheDocument();

    const shopNowLink = screen.getByRole('button', { name: 'Shop now' });
    expect(shopNowLink).toHaveAttribute('href', '/products');

    const createAccountLink = screen.getByRole('button', { name: 'Create account' });
    expect(createAccountLink).toHaveAttribute('href', '/register');
  });

  it('renders logged-in content using user first name and appropriate links', () => {
    AuthContextModule.useAuth.mockReturnValue({
      isAuthenticated: true,
      user: { name: 'Alice Smith' },
    });

    render(
      <MemoryRouter>
        <Hero />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Welcome back, Alice' })).toBeInTheDocument();
    expect(
      screen.getByText('Fresh picks based on what you browse, save and buy.')
    ).toBeInTheDocument();

    const browseLink = screen.getByRole('button', { name: 'Browse all products' });
    expect(browseLink).toHaveAttribute('href', '/products');

    const ordersLink = screen.getByRole('button', { name: 'My orders' });
    expect(ordersLink).toHaveAttribute('href', '/orders');
  });
});
