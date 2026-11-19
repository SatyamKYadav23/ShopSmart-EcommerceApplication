import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { DollarSign } from 'lucide-react';
import StatCard from './StatCard';

describe('StatCard component', () => {
  it('renders label, value, hint, and icon', () => {
    render(
      <StatCard
        label="Total Revenue"
        value="₹12,500"
        hint="Includes all paid orders"
        icon={DollarSign}
        tone="success"
      />
    );

    expect(screen.getByText('Total Revenue')).toBeInTheDocument();
    expect(screen.getByText('₹12,500')).toBeInTheDocument();
    expect(screen.getByText('Includes all paid orders')).toBeInTheDocument();
  });

  it('renders skeleton while loading', () => {
    const { container } = render(
      <StatCard
        label="Total Revenue"
        value="₹12,500"
        hint="Includes all paid orders"
        loading={true}
      />
    );

    // Label and value should not be present while loading
    expect(screen.queryByText('Total Revenue')).not.toBeInTheDocument();
    expect(screen.queryByText('₹12,500')).not.toBeInTheDocument();

    // Skeletons are rendered
    const skeletons = container.querySelectorAll('.animate-pulse');
    expect(skeletons.length).toBeGreaterThan(0);
  });
});
