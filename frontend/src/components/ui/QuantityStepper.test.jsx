import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import QuantityStepper from './QuantityStepper';

describe('QuantityStepper component', () => {
  it('cannot go below min and disables minus button at min', async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();
    render(<QuantityStepper value={1} min={1} max={5} onChange={handleChange} />);

    const decBtn = screen.getByRole('button', { name: /decrease quantity/i });
    expect(decBtn).toBeDisabled();

    await user.click(decBtn);
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('cannot go above max and disables plus button at max', async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();
    render(<QuantityStepper value={5} min={1} max={5} onChange={handleChange} />);

    const incBtn = screen.getByRole('button', { name: /increase quantity/i });
    expect(incBtn).toBeDisabled();

    await user.click(incBtn);
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('increments value on plus click and decrements on minus click', async () => {
    const handleChange = vi.fn();
    const user = userEvent.setup();
    render(<QuantityStepper value={3} min={1} max={5} onChange={handleChange} />);

    const incBtn = screen.getByRole('button', { name: /increase quantity/i });
    const decBtn = screen.getByRole('button', { name: /decrease quantity/i });

    await user.click(incBtn);
    expect(handleChange).toHaveBeenCalledWith(4);

    await user.click(decBtn);
    expect(handleChange).toHaveBeenCalledWith(2);
  });

  it('clamps to max on blur when typed value exceeds max', () => {
    const handleChange = vi.fn();
    render(<QuantityStepper value={2} min={1} max={10} onChange={handleChange} />);

    const input = screen.getByRole('textbox', { name: /quantity/i });
    fireEvent.change(input, { target: { value: '99' } });
    fireEvent.blur(input);

    expect(handleChange).toHaveBeenCalledWith(10);
    expect(input.value).toBe('10');
  });

  it('clamps to min on blur when typed value is below min or invalid', () => {
    const handleChange = vi.fn();
    render(<QuantityStepper value={2} min={1} max={10} onChange={handleChange} />);

    const input = screen.getByRole('textbox', { name: /quantity/i });
    fireEvent.change(input, { target: { value: '0' } });
    fireEvent.blur(input);

    expect(handleChange).toHaveBeenCalledWith(1);
    expect(input.value).toBe('1');
  });
});
