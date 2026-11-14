import React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AuthProvider, useAuth } from './AuthContext';
import { ToastProvider } from '../components/ui/Toast';
import { TOKEN_KEY } from '../utils/constants';
import * as authApi from '../api/auth';

vi.mock('../api/auth', () => ({
  me: vi.fn(),
  login: vi.fn(),
  register: vi.fn(),
}));

function ConsumerComponent({ onAuthReady }) {
  const auth = useAuth();
  React.useEffect(() => {
    onAuthReady?.(auth);
  }, [auth, onAuthReady]);

  return (
    <div>
      <div data-testid="status">{auth.status}</div>
      <div data-testid="user">{auth.user ? auth.user.name : 'null'}</div>
      <button onClick={() => auth.login('test@example.com', 'password123')}>Login</button>
      <button onClick={() => auth.register('Charlie', 'charlie@example.com', 'password123')}>
        Register
      </button>
      <button onClick={() => auth.logout()}>Logout</button>
    </div>
  );
}

function renderWithProviders(onAuthReady) {
  return render(
    <ToastProvider>
      <AuthProvider>
        <ConsumerComponent onAuthReady={onAuthReady} />
      </AuthProvider>
    </ToastProvider>
  );
}

describe('AuthContext and useAuth', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('no token -> guest without calling the API', async () => {
    renderWithProviders();

    expect(screen.getByTestId('status')).toHaveTextContent('guest');
    expect(screen.getByTestId('user')).toHaveTextContent('null');
    expect(authApi.me).not.toHaveBeenCalled();
  });

  it('token + me success -> authenticated', async () => {
    localStorage.setItem(TOKEN_KEY, 'valid-token');
    authApi.me.mockResolvedValueOnce({
      id: 1,
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role: 'CUSTOMER',
    });

    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
      expect(screen.getByTestId('user')).toHaveTextContent('Alice Johnson');
    });
    expect(authApi.me).toHaveBeenCalledTimes(1);
  });

  it('token + me failure -> guest and the token is removed', async () => {
    localStorage.setItem(TOKEN_KEY, 'expired-token');
    authApi.me.mockRejectedValueOnce(new Error('Unauthorized'));

    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('guest');
      expect(screen.getByTestId('user')).toHaveTextContent('null');
    });

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('login stores the token, sets the user, and sets status to authenticated', async () => {
    authApi.login.mockResolvedValueOnce({
      token: 'login-token-123',
      user: { id: 2, name: 'Bob Smith', email: 'bob@example.com', role: 'CUSTOMER' },
    });

    renderWithProviders();
    expect(screen.getByTestId('status')).toHaveTextContent('guest');

    await act(async () => {
      screen.getByText('Login').click();
    });

    expect(localStorage.getItem(TOKEN_KEY)).toBe('login-token-123');
    expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
    expect(screen.getByTestId('user')).toHaveTextContent('Bob Smith');
  });

  it('register stores the token, sets the user, and sets status to authenticated', async () => {
    authApi.register.mockResolvedValueOnce({
      token: 'register-token-456',
      user: { id: 3, name: 'Charlie', email: 'charlie@example.com', role: 'CUSTOMER' },
    });

    renderWithProviders();

    await act(async () => {
      screen.getByText('Register').click();
    });

    expect(localStorage.getItem(TOKEN_KEY)).toBe('register-token-456');
    expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
    expect(screen.getByTestId('user')).toHaveTextContent('Charlie');
  });

  it('logout clears the token and sets guest', async () => {
    localStorage.setItem(TOKEN_KEY, 'active-token');
    authApi.me.mockResolvedValueOnce({
      id: 1,
      name: 'Alice',
      email: 'alice@example.com',
      role: 'CUSTOMER',
    });

    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
    });

    await act(async () => {
      screen.getByText('Logout').click();
    });

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(screen.getByTestId('status')).toHaveTextContent('guest');
    expect(screen.getByTestId('user')).toHaveTextContent('null');
  });

  it('auth:unauthorized event logs an authenticated user out and displays toast', async () => {
    localStorage.setItem(TOKEN_KEY, 'active-token');
    authApi.me.mockResolvedValueOnce({
      id: 1,
      name: 'Alice',
      email: 'alice@example.com',
      role: 'CUSTOMER',
    });

    renderWithProviders();

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
    });

    act(() => {
      window.dispatchEvent(new CustomEvent('auth:unauthorized'));
    });

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('guest');
      expect(screen.getByTestId('user')).toHaveTextContent('null');
      expect(
        screen.getByText('Your session expired. Please log in again.')
      ).toBeInTheDocument();
    });
  });
});
