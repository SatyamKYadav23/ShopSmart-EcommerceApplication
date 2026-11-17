import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Styleguide from './Styleguide';

vi.mock('../components/ui/Toast', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));

describe('Styleguide page', () => {
  let originalConsoleError;

  beforeEach(() => {
    originalConsoleError = console.error;
    console.error = vi.fn();
  });

  afterEach(() => {
    console.error = originalConsoleError;
  });

  it('renders design system sections', () => {
    render(
      <MemoryRouter>
        <Styleguide />
      </MemoryRouter>
    );

    expect(screen.getByText('ShopSmart Design System')).toBeInTheDocument();
    expect(screen.getByText('11. Error boundary demo')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trigger render error' })).toBeInTheDocument();
  });

  it('triggers error boundary fallback when clicking Trigger render error button', () => {
    render(
      <MemoryRouter>
        <Styleguide />
      </MemoryRouter>
    );

    const triggerBtn = screen.getByRole('button', { name: 'Trigger render error' });
    fireEvent.click(triggerBtn);

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go home' })).toBeInTheDocument();
  });
});
