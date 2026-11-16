import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient from './client';
import { placeOrder, getOrder, getOrders, cancelOrder } from './orders';

vi.mock('./client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('orders API module', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('placeOrder', () => {
    it('sends POST /orders with order payload and returns data', async () => {
      const orderData = {
        paymentMethod: 'COD',
        shippingName: 'John Doe',
        shippingPhone: '+91 9876543210',
        shippingAddress: '123 Main St, Mumbai - 400001',
      };
      const responseData = { id: 101, status: 'PLACED', totalAmount: 1500 };
      apiClient.post.mockResolvedValueOnce({ data: responseData });

      const result = await placeOrder(orderData);

      expect(apiClient.post).toHaveBeenCalledWith('/orders', orderData);
      expect(result).toEqual(responseData);
    });
  });

  describe('getOrder', () => {
    it('sends GET /orders/{id} and returns data', async () => {
      const responseData = { id: 101, status: 'PLACED', totalAmount: 1500 };
      apiClient.get.mockResolvedValueOnce({ data: responseData });

      const result = await getOrder(101);

      expect(apiClient.get).toHaveBeenCalledWith('/orders/101');
      expect(result).toEqual(responseData);
    });
  });

  describe('getOrders', () => {
    it('sends GET /orders with page and size params', async () => {
      const mockPageResponse = { content: [], page: 1, size: 10, totalPages: 3 };
      apiClient.get.mockResolvedValueOnce({ data: mockPageResponse });

      const result = await getOrders(1, 10);

      expect(apiClient.get).toHaveBeenCalledWith('/orders', {
        params: { page: 1, size: 10 },
      });
      expect(result).toEqual(mockPageResponse);
    });
  });

  describe('cancelOrder', () => {
    it('sends POST /orders/{id}/cancel and returns data', async () => {
      const responseData = { id: 101, status: 'CANCELLED' };
      apiClient.post.mockResolvedValueOnce({ data: responseData });

      const result = await cancelOrder(101);

      expect(apiClient.post).toHaveBeenCalledWith('/orders/101/cancel');
      expect(result).toEqual(responseData);
    });
  });
});
