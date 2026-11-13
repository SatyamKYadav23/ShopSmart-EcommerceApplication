import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import EmptyState from './EmptyState';
import ErrorState from './ErrorState';
import Button from './Button';

describe('EmptyState & ErrorState components', () => {
  it('EmptyState renders title, description, and action', async () => {
    const handleAction = vi.fn();
    const user = userEvent.setup();
    render(
      <EmptyState
        title="No Products Found"
        description="Try adjusting your search filters to find what you are looking for."
        action={<Button onClick={handleAction}>Clear Filters</Button>}
      />
    );

    expect(screen.getByText('No Products Found')).toBeInTheDocument();
    expect(
      screen.getByText('Try adjusting your search filters to find what you are looking for.')
    ).toBeInTheDocument();

    const actionBtn = screen.getByRole('button', { name: /clear filters/i });
    expect(actionBtn).toBeInTheDocument();

    await user.click(actionBtn);
    expect(handleAction).toHaveBeenCalledTimes(1);
  });

  it('ErrorState renders message and Retry button which triggers onRetry', async () => {
    const handleRetry = vi.fn();
    const user = userEvent.setup();
    render(
      <ErrorState
        message="Failed to connect to the server."
        onRetry={handleRetry}
      />
    );

    expect(screen.getByText('Unable to load data')).toBeInTheDocument();
    expect(screen.getByText('Failed to connect to the server.')).toBeInTheDocument();

    const retryBtn = screen.getByRole('button', { name: /retry/i });
    expect(retryBtn).toBeInTheDocument();

    await user.click(retryBtn);
    expect(handleRetry).toHaveBeenCalledTimes(1);
  });
});
