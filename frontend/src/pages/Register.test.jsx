import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Register from './Register';
import * as AuthContextModule from '../context/AuthContext';
import { ToastProvider } from '../components/ui/Toast';

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="current-path">{location.pathname}</div>;
}

describe('Register Page', () => {
  let mockRegister;

  beforeEach(() => {
    vi.clearAllMocks();
    mockRegister = vi.fn();
    AuthContextModule.useAuth.mockReturnValue({
      register: mockRegister,
      status: 'guest',
      user: null,
    });
  });

  it('shows password mismatch error when passwords do not match', () => {
    render(
      <ToastProvider>
        <MemoryRouter>
          <Register />
        </MemoryRouter>
      </ToastProvider>
    );

    const nameInput = screen.getByLabelText(/full name/i);
    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/^password/i);
    const confirmInput = screen.getByLabelText(/confirm password/i);
    const submitBtn = screen.getByRole('button', { name: /create account/i });

    fireEvent.change(nameInput, { target: { value: 'Bob Smith' } });
    fireEvent.change(emailInput, { target: { value: 'bob@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'Password123' } });
    fireEvent.change(confirmInput, { target: { value: 'Password999' } });
    fireEvent.click(submitBtn);

    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('shows error on email field and alert banner on 409 Conflict', async () => {
    mockRegister.mockRejectedValueOnce({
      response: {
        status: 409,
        data: { message: 'Email already registered' },
      },
    });

    render(
      <ToastProvider>
        <MemoryRouter>
          <Register />
        </MemoryRouter>
      </ToastProvider>
    );

    const nameInput = screen.getByLabelText(/full name/i);
    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/^password/i);
    const confirmInput = screen.getByLabelText(/confirm password/i);
    const submitBtn = screen.getByRole('button', { name: /create account/i });

    fireEvent.change(nameInput, { target: { value: 'Bob Smith' } });
    fireEvent.change(emailInput, { target: { value: 'existing@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'Password123' } });
    fireEvent.change(confirmInput, { target: { value: 'Password123' } });
    fireEvent.click(submitBtn);

    const alertBanner = await screen.findByRole('alert');
    expect(alertBanner).toHaveTextContent('Email already registered');
    expect(screen.getByText('Email is already registered')).toBeInTheDocument();
  });

  it('calls register with inputs and navigates to "/" on success', async () => {
    mockRegister.mockResolvedValueOnce({
      token: 'jwt-reg-123',
      user: { id: 10, name: 'Alice Walker', email: 'alice.w@example.com', role: 'CUSTOMER' },
    });

    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/register']}>
          <Routes>
            <Route path="/register" element={<Register />} />
            <Route path="/" element={<LocationDisplay />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    );

    const nameInput = screen.getByLabelText(/full name/i);
    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/^password/i);
    const confirmInput = screen.getByLabelText(/confirm password/i);
    const submitBtn = screen.getByRole('button', { name: /create account/i });

    fireEvent.change(nameInput, { target: { value: 'Alice Walker' } });
    fireEvent.change(emailInput, { target: { value: 'alice.w@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'Password123' } });
    fireEvent.change(confirmInput, { target: { value: 'Password123' } });
    fireEvent.click(submitBtn);

    expect(mockRegister).toHaveBeenCalledWith(
      'Alice Walker',
      'alice.w@example.com',
      'Password123'
    );

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/');
    });
  });
});
