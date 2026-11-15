import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import useRequireAuth from './useRequireAuth';
import * as AuthContextModule from '../context/AuthContext';
import * as ToastModule from '../components/ui/Toast';

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../components/ui/Toast', () => ({
  useToast: vi.fn(),
}));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

function TestConsumer({ actionFn, message }) {
  const requireAuth = useRequireAuth();
  const location = useLocation();

  return (
    <div>
      <span data-testid="current-path">{location.pathname}{location.search}</span>
      <button onClick={() => requireAuth(actionFn, message)}>Trigger</button>
    </div>
  );
}

describe('useRequireAuth hook', () => {
  const mockToast = {
    info: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    ToastModule.useToast.mockReturnValue(mockToast);
  });

  it('executes the callback when user is authenticated', () => {
    AuthContextModule.useAuth.mockReturnValue({ isAuthenticated: true });
    const action = vi.fn();

    render(
      <MemoryRouter initialEntries={['/products?cat=1']}>
        <TestConsumer actionFn={action} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Trigger' }));

    expect(action).toHaveBeenCalledTimes(1);
    expect(mockToast.info).not.toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('shows toast and redirects to /login with return state when guest', () => {
    AuthContextModule.useAuth.mockReturnValue({ isAuthenticated: false });
    const action = vi.fn();

    render(
      <MemoryRouter initialEntries={['/products?cat=1']}>
        <TestConsumer actionFn={action} message="Please sign in to add to cart" />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Trigger' }));

    expect(action).not.toHaveBeenCalled();
    expect(mockToast.info).toHaveBeenCalledWith('Please sign in to add to cart');
    expect(mockNavigate).toHaveBeenCalledWith('/login', {
      state: {
        from: {
          pathname: '/products',
          search: '?cat=1',
        },
      },
    });
  });
});
