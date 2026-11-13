import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect } from 'vitest';
import Input from './Input';

describe('Input component', () => {
  it('associates label with input using htmlFor and id', () => {
    render(<Input label="Email Address" id="email-field" />);
    const label = screen.getByText('Email Address');
    const input = screen.getByLabelText('Email Address');
    expect(label).toHaveAttribute('for', 'email-field');
    expect(input).toHaveAttribute('id', 'email-field');
  });

  it('sets aria-invalid="true" and aria-describedby pointing to error id when error is provided', () => {
    render(<Input label="Email" id="email" error="Please enter a valid email" />);
    const input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'email-error');
    expect(screen.getByText('Please enter a valid email')).toHaveAttribute('id', 'email-error');
  });

  it('sets aria-describedby pointing to hint id when hint is provided', () => {
    render(<Input label="Password" id="pwd" hint="Must be at least 8 characters" />);
    const input = screen.getByLabelText('Password');
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).toHaveAttribute('aria-describedby', 'pwd-hint');
    expect(screen.getByText('Must be at least 8 characters')).toHaveAttribute('id', 'pwd-hint');
  });

  it('toggles password visibility between password and text, flipping aria-label', async () => {
    const user = userEvent.setup();
    render(<Input label="Password" type="password" />);
    const input = screen.getByLabelText('Password');
    expect(input).toHaveAttribute('type', 'password');

    const toggleBtn = screen.getByRole('button', { name: /show password/i });
    expect(toggleBtn).toBeInTheDocument();

    await user.click(toggleBtn);
    expect(input).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: /hide password/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /hide password/i }));
    expect(input).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: /show password/i })).toBeInTheDocument();
  });
});
