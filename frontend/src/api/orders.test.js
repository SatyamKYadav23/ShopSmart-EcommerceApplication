import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient from './client';
import { placeOrder, getOrder } from './orders';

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
});
