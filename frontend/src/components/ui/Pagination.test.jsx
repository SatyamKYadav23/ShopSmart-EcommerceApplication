import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import Pagination from './Pagination';

describe('Pagination component', () => {
  it('renders nothing when totalPages <= 1', () => {
    const { container: c0 } = render(<Pagination page={0} totalPages={0} onChange={() => {}} />);
    expect(c0.firstChild).toBeNull();

    const { container: c1 } = render(<Pagination page={0} totalPages={1} onChange={() => {}} />);
    expect(c1.firstChild).toBeNull();
  });

  it('renders page slots with ellipsis for 12 pages', () => {
    render(<Pagination page={0} totalPages={12} onChange={() => {}} />);
    expect(screen.getByRole('button', { name: 'Page 1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Page 2' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Page 3' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Page 4' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Page 5' })).toBeInTheDocument();
    expect(screen.getByText('…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Page 12' })).toBeInTheDocument();
  });

  it('calls onChange with 0-based page index when a page button is clicked', async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();
    render(<Pagination page={0} totalPages={12} onChange={handleChange} />);
    await user.click(screen.getByRole('button', { name: 'Page 3' }));
    expect(handleChange).toHaveBeenCalledWith(2);
  });

  it('disables previous button on first page (page 0)', () => {
    render(<Pagination page={0} totalPages={5} onChange={() => {}} />);
    const prevBtn = screen.getByRole('button', { name: /previous page/i });
    expect(prevBtn).toBeDisabled();
    const nextBtn = screen.getByRole('button', { name: /next page/i });
    expect(nextBtn).not.toBeDisabled();
  });

  it('disables next button on last page', () => {
    render(<Pagination page={4} totalPages={5} onChange={() => {}} />);
    const prevBtn = screen.getByRole('button', { name: /previous page/i });
    expect(prevBtn).not.toBeDisabled();
    const nextBtn = screen.getByRole('button', { name: /next page/i });
    expect(nextBtn).toBeDisabled();
  });

  it('clicking next/prev calls onChange with page + 1 or page - 1', async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();
    render(<Pagination page={2} totalPages={5} onChange={handleChange} />);

    await user.click(screen.getByRole('button', { name: /previous page/i }));
    expect(handleChange).toHaveBeenCalledWith(1);

    await user.click(screen.getByRole('button', { name: /next page/i }));
    expect(handleChange).toHaveBeenCalledWith(3);
  });
});
