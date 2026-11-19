import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient from './client';
import { getAdminStats } from './admin';

vi.mock('./client', () => ({
  default: {
    get: vi.fn(),
  },
}));

describe('admin API module', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getAdminStats', () => {
    it('sends GET /admin/stats and returns data', async () => {
      const mockStats = {
        totalUsers: 11,
        totalOrders: 42,
        totalRevenue: 12500.5,
        lowStockThreshold: 5,
        lowStockCount: 3,
        ordersByStatus: {
          PLACED: 10,
          SHIPPED: 15,
          DELIVERED: 12,
          CANCELLED: 5,
        },
        topProducts: [],
        lowStockProducts: [],
        salesLast7Days: [],
      };
      apiClient.get.mockResolvedValueOnce({ data: mockStats });

      const result = await getAdminStats();

      expect(apiClient.get).toHaveBeenCalledWith('/admin/stats');
      expect(result).toEqual(mockStats);
    });
  });
});
