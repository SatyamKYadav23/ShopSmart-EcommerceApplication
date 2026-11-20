import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient from './client';
import {
  getAdminStats,
  getAdminProducts,
  getAdminProduct,
  restoreProduct,
} from './admin';

vi.mock('./client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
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

  describe('getAdminProducts', () => {
    it('sends GET /admin/products with non-empty params only', async () => {
      const mockPage = { content: [], totalElements: 0, totalPages: 0 };
      apiClient.get.mockResolvedValueOnce({ data: mockPage });

      const params = {
        q: 'phone',
        categoryId: '',
        status: 'active',
        sort: 'newest',
        page: 0,
        size: 10,
        emptyVal: null,
        undefinedVal: undefined,
      };

      const result = await getAdminProducts(params);

      expect(apiClient.get).toHaveBeenCalledWith('/admin/products', {
        params: {
          q: 'phone',
          status: 'active',
          sort: 'newest',
          page: 0,
          size: 10,
        },
      });
      expect(result).toEqual(mockPage);
    });
  });

  describe('getAdminProduct', () => {
    it('sends GET /admin/products/{id} and returns data', async () => {
      const mockProduct = { id: 42, name: 'Sample Item' };
      apiClient.get.mockResolvedValueOnce({ data: mockProduct });

      const result = await getAdminProduct(42);

      expect(apiClient.get).toHaveBeenCalledWith('/admin/products/42');
      expect(result).toEqual(mockProduct);
    });
  });

  describe('restoreProduct', () => {
    it('sends POST /admin/products/{id}/restore and returns data', async () => {
      const mockProduct = { id: 42, active: true };
      apiClient.post.mockResolvedValueOnce({ data: mockProduct });

      const result = await restoreProduct(42);

      expect(apiClient.post).toHaveBeenCalledWith('/admin/products/42/restore');
      expect(result).toEqual(mockProduct);
    });
  });
});
