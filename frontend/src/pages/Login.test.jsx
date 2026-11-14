import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Login from './Login';
import * as AuthContextModule from '../context/AuthContext';
import { ToastProvider } from '../components/ui/Toast';

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="current-path">{location.pathname}</div>;
}

describe('Login Page', () => {
  let mockLogin;

  beforeEach(() => {
    vi.clearAllMocks();
    mockLogin = vi.fn();
    AuthContextModule.useAuth.mockReturnValue({
      login: mockLogin,
      status: 'guest',
      user: null,
    });
  });

  it('shows inline errors on empty submit and does not call login', () => {
    render(
      <ToastProvider>
        <MemoryRouter>
          <Login />
        </MemoryRouter>
      </ToastProvider>
    );

    const submitBtn = screen.getByRole('button', { name: /sign in/i });
    fireEvent.click(submitBtn);

    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('calls login with typed values and navigates to "from" location on success', async () => {
    mockLogin.mockResolvedValueOnce({
      token: 'jwt-123',
      user: { id: 1, name: 'Alice Smith', email: 'alice@example.com', role: 'CUSTOMER' },
    });

    render(
      <ToastProvider>
        <MemoryRouter
          initialEntries={[{ pathname: '/login', state: { from: { pathname: '/checkout' } } }]}
        >
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/checkout" element={<LocationDisplay />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    );

    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/^password/i);
    const submitBtn = screen.getByRole('button', { name: /sign in/i });

    fireEvent.change(emailInput, { target: { value: 'alice@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'Secret@123' } });
    fireEvent.click(submitBtn);

    expect(mockLogin).toHaveBeenCalledWith('alice@example.com', 'Secret@123');

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/checkout');
    });
  });

  it('shows red alert banner "Invalid email or password" on 401 error', async () => {
    mockLogin.mockRejectedValueOnce({
      response: {
        status: 401,
        data: { message: 'Bad credentials' },
      },
    });

    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/login']}>
          <Login />
        </MemoryRouter>
      </ToastProvider>
    );

    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/^password/i);
    const submitBtn = screen.getByRole('button', { name: /sign in/i });

    fireEvent.change(emailInput, { target: { value: 'wrong@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'WrongPass123' } });
    fireEvent.click(submitBtn);

    const alertBanner = await screen.findByRole('alert');
    expect(alertBanner).toHaveTextContent('Invalid email or password');
  });

  it('fills email and password fields when clicking demo account button', () => {
    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/login']}>
          <Login />
        </MemoryRouter>
      </ToastProvider>
    );

    const demoBtn = screen.getByRole('button', { name: /use demo account/i });
    fireEvent.click(demoBtn);

    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/^password/i);

    expect(emailInput.value).toBe('demo@shopsmart.com');
    expect(passwordInput.value).toBe('Demo@123');
  });
});
