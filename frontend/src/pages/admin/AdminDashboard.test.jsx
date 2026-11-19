import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import AdminDashboard from './AdminDashboard';
import * as AdminApi from '../../api/admin';

vi.mock('../../api/admin', () => ({
  getAdminStats: vi.fn(),
}));

const mockStatsData = {
  totalUsers: 15,
  totalOrders: 64,
  totalRevenue: 28450.5,
  lowStockThreshold: 5,
  lowStockCount: 9,
  ordersByStatus: {
    PLACED: 14,
    SHIPPED: 25,
    DELIVERED: 20,
    CANCELLED: 5,
  },
  topProducts: [
    {
      productId: 1,
      name: 'Wireless Mouse',
      imageUrl: 'https://example.com/mouse.jpg',
      purchaseCount: 30,
    },
  ],
  lowStockProducts: [
    {
      productId: 2,
      name: 'USB-C Cable',
      imageUrl: 'https://example.com/cable.jpg',
      stock: 2,
    },
  ],
  salesLast7Days: [
    { date: '2026-11-11', orderCount: 2, revenue: 1000 },
    { date: '2026-11-12', orderCount: 4, revenue: 2000 },
    { date: '2026-11-13', orderCount: 0, revenue: 0 },
    { date: '2026-11-14', orderCount: 5, revenue: 3500 },
    { date: '2026-11-15', orderCount: 8, revenue: 6000 },
    { date: '2026-11-16', orderCount: 12, revenue: 8000 },
    { date: '2026-11-17', orderCount: 10, revenue: 7950.5 },
  ],
};

describe('AdminDashboard page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders skeletons while loading', () => {
    AdminApi.getAdminStats.mockReturnValue(new Promise(() => {}));

    const { container } = render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
    expect(screen.queryByText('₹28,450.50')).not.toBeInTheDocument();
  });

  it('renders all numbers from the API', async () => {
    AdminApi.getAdminStats.mockResolvedValueOnce(mockStatsData);

    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('₹28,450.50')).toBeInTheDocument();
    });

    expect(screen.getByText('64')).toBeInTheDocument();
    expect(screen.getByText('15')).toBeInTheDocument();
    expect(screen.getByText('9')).toBeInTheDocument();
    expect(screen.getByText('at or below 5 units')).toBeInTheDocument();
    expect(document.title).toBe('Admin - Dashboard');
  });

  it('clicking Refresh calls the API again and updates data', async () => {
    const user = userEvent.setup();
    AdminApi.getAdminStats.mockResolvedValueOnce(mockStatsData);

    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('64')).toBeInTheDocument();
    });
    expect(AdminApi.getAdminStats).toHaveBeenCalledTimes(1);

    const updatedStats = {
      ...mockStatsData,
      totalOrders: 65,
    };
    AdminApi.getAdminStats.mockResolvedValueOnce(updatedStats);

    const refreshButton = screen.getByRole('button', { name: /Refresh/i });
    await user.click(refreshButton);

    await waitFor(() => {
      expect(screen.getByText('65')).toBeInTheDocument();
    });
    expect(AdminApi.getAdminStats).toHaveBeenCalledTimes(2);
  });

  it('shows ErrorState on error with Retry button that retries API call', async () => {
    const user = userEvent.setup();
    AdminApi.getAdminStats.mockRejectedValueOnce(new Error('Network error'));

    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Unable to load data')).toBeInTheDocument();
    });

    const retryButton = screen.getByRole('button', { name: /Retry/i });
    expect(retryButton).toBeInTheDocument();

    AdminApi.getAdminStats.mockResolvedValueOnce(mockStatsData);
    await user.click(retryButton);

    await waitFor(() => {
      expect(screen.getByText('64')).toBeInTheDocument();
    });
    expect(AdminApi.getAdminStats).toHaveBeenCalledTimes(2);
  });
});
