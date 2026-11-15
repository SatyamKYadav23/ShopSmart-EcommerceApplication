import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient from './client';
import {
  getReviews,
  getMyReview,
  createReview,
  updateReview,
} from './reviews';

vi.mock('./client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}));

describe('reviews API module', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getReviews', () => {
    it('fetches reviews with productId, page and size', async () => {
      const mockData = { content: [], page: 0, totalPages: 1 };
      apiClient.get.mockResolvedValueOnce({ data: mockData });

      const result = await getReviews(42, 1, 5);

      expect(apiClient.get).toHaveBeenCalledWith('/products/42/reviews', {
        params: { page: 1, size: 5 },
      });
      expect(result).toEqual(mockData);
    });

    it('uses default page 0 and size 5 if omitted', async () => {
      apiClient.get.mockResolvedValueOnce({ data: {} });

      await getReviews(42);

      expect(apiClient.get).toHaveBeenCalledWith('/products/42/reviews', {
        params: { page: 0, size: 5 },
      });
    });
  });

  describe('getMyReview', () => {
    it('returns review data when response status is 200', async () => {
      const mockReview = { id: 1, rating: 5, comment: 'Great product' };
      apiClient.get.mockResolvedValueOnce({ status: 200, data: mockReview });

      const result = await getMyReview(42);

      expect(apiClient.get).toHaveBeenCalledWith('/reviews/mine', {
        params: { productId: 42 },
      });
      expect(result).toEqual(mockReview);
    });

    it('returns null for a 204 No Content response', async () => {
      apiClient.get.mockResolvedValueOnce({ status: 204, data: '' });

      const result = await getMyReview(42);

      expect(apiClient.get).toHaveBeenCalledWith('/reviews/mine', {
        params: { productId: 42 },
      });
      expect(result).toBeNull();
    });

    it('returns null if response data is empty or undefined', async () => {
      apiClient.get.mockResolvedValueOnce({ status: 200, data: null });

      const result = await getMyReview(42);
      expect(result).toBeNull();
    });
  });

  describe('createReview', () => {
    it('posts rating and comment to /products/:id/reviews', async () => {
      const mockCreated = { id: 10, rating: 4, comment: 'Nice' };
      apiClient.post.mockResolvedValueOnce({ data: mockCreated });

      const result = await createReview(42, { rating: 4, comment: 'Nice' });

      expect(apiClient.post).toHaveBeenCalledWith('/products/42/reviews', {
        rating: 4,
        comment: 'Nice',
      });
      expect(result).toEqual(mockCreated);
    });
  });

  describe('updateReview', () => {
    it('puts rating and comment to /reviews/:id', async () => {
      const mockUpdated = { id: 10, rating: 5, comment: 'Updated' };
      apiClient.put.mockResolvedValueOnce({ data: mockUpdated });

      const result = await updateReview(10, { rating: 5, comment: 'Updated' });

      expect(apiClient.put).toHaveBeenCalledWith('/reviews/10', {
        rating: 5,
        comment: 'Updated',
      });
      expect(result).toEqual(mockUpdated);
    });
  });
});
