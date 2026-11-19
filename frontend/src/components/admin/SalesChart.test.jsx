import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import SalesChart from './SalesChart';

const mockSalesData = [
  { date: '2026-11-11', orderCount: 2, revenue: 100.0 },
  { date: '2026-11-12', orderCount: 4, revenue: 250.0 },
  { date: '2026-11-13', orderCount: 0, revenue: 0.0 },
  { date: '2026-11-14', orderCount: 1, revenue: 50.0 },
  { date: '2026-11-15', orderCount: 8, revenue: 500.0 }, // max revenue & max orders
  { date: '2026-11-16', orderCount: 3, revenue: 180.0 },
  { date: '2026-11-17', orderCount: 5, revenue: 320.0 },
];

describe('SalesChart component', () => {
  it('renders seven bars scaled to maximum and zero day has 0% height', () => {
    const { container } = render(
      <SalesChart data={mockSalesData} metric="revenue" />
    );

    const bars = container.querySelectorAll('[role="graphics-symbol"]');
    expect(bars).toHaveLength(7);

    // Day 5 (index 4) is max revenue (500) -> 100% height
    expect(bars[4]).toHaveStyle({ height: '100%' });

    // Day 3 (index 2) has 0 revenue -> 0% height
    expect(bars[2]).toHaveStyle({ height: '0%' });
  });

  it('accessible table has exactly seven rows in tbody', () => {
    render(<SalesChart data={mockSalesData} metric="revenue" />);

    const table = screen.getByRole('table', { hidden: true });
    expect(table).toBeInTheDocument();

    const rows = table.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(7);
  });

  it('hover and focus shows the value via title and aria-label', () => {
    const { container } = render(
      <SalesChart data={mockSalesData} metric="revenue" />
    );

    const bars = container.querySelectorAll('[role="graphics-symbol"]');
    const maxBar = bars[4];

    expect(maxBar).toHaveAttribute('title', expect.stringContaining('₹500'));
    expect(maxBar).toHaveAttribute('aria-label', expect.stringContaining('₹500'));
  });

  it('switching metric changes values, labels, and heights', async () => {
    const user = userEvent.setup();
    const handleMetricChange = vi.fn();

    const { rerender, container } = render(
      <SalesChart
        data={mockSalesData}
        metric="revenue"
        onMetricChange={handleMetricChange}
      />
    );

    // Initial state: Revenue button is pressed
    const revenueBtn = screen.getByRole('button', { name: 'Revenue' });
    const ordersBtn = screen.getByRole('button', { name: 'Orders' });

    expect(revenueBtn).toHaveAttribute('aria-pressed', 'true');
    expect(ordersBtn).toHaveAttribute('aria-pressed', 'false');

    // Click Orders button
    await user.click(ordersBtn);
    expect(handleMetricChange).toHaveBeenCalledWith('orders');

    // Re-render with metric="orders"
    rerender(
      <SalesChart
        data={mockSalesData}
        metric="orders"
        onMetricChange={handleMetricChange}
      />
    );

    expect(ordersBtn).toHaveAttribute('aria-pressed', 'true');
    expect(revenueBtn).toHaveAttribute('aria-pressed', 'false');

    // Day 5 (index 4) is 8 orders -> title has "8 orders"
    const bars = container.querySelectorAll('[role="graphics-symbol"]');
    expect(bars[4]).toHaveAttribute('title', expect.stringContaining('8 orders'));
    expect(bars[4]).toHaveAttribute('aria-label', expect.stringContaining('8 orders'));

    // Day 4 (index 3) is 1 order -> title has "1 order"
    expect(bars[3]).toHaveAttribute('title', expect.stringContaining('1 order'));
  });
});
