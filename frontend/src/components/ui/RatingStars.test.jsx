import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import RatingStars from './RatingStars';

describe('RatingStars component', () => {
  it('renders 5 stars with correct aria-label in display mode', () => {
    const { container } = render(<RatingStars value={3.5} count={42} />);
    expect(screen.getByLabelText('3.5 out of 5 stars')).toBeInTheDocument();
    expect(screen.getByText('(42)')).toBeInTheDocument();

    // 3 full stars + 1 fractional star container + 1 empty star = 5 star units
    // The fractional star has 2 SVGs inside its wrapper, full/empty stars have 1 SVG each:
    // Total SVGs = 3 (full) + 2 (fractional) + 1 (empty) = 6 SVGs
    const svgs = container.querySelectorAll('svg');
    expect(svgs.length).toBeGreaterThanOrEqual(5);
  });

  it('renders interactive mode with role="radiogroup"', () => {
    render(<RatingStars interactive value={3} onChange={() => {}} />);
    const group = screen.getByRole('radiogroup', { name: /rating/i });
    expect(group).toBeInTheDocument();

    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(5);
    expect(radios[2]).toHaveAttribute('aria-checked', 'true');
    expect(radios[0]).toHaveAttribute('aria-checked', 'false');
  });

  it('calls onChange when clicking a star in interactive mode', async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();
    render(<RatingStars interactive value={2} onChange={handleChange} />);

    const star4 = screen.getByRole('radio', { name: '4 out of 5 stars' });
    await user.click(star4);
    expect(handleChange).toHaveBeenCalledWith(4);
  });

  it('changes rating using ArrowRight and ArrowLeft keys in interactive mode', () => {
    const handleChange = vi.fn();
    render(<RatingStars interactive value={3} onChange={handleChange} />);

    const radio = screen.getAllByRole('radio')[2];
    fireEvent.keyDown(radio, { key: 'ArrowRight' });
    expect(handleChange).toHaveBeenCalledWith(4);

    fireEvent.keyDown(radio, { key: 'ArrowLeft' });
    expect(handleChange).toHaveBeenCalledWith(2);
  });
});
