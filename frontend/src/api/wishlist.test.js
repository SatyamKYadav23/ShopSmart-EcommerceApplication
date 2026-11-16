import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient from './client';
import {
  getWishlistIds,
  getWishlist,
  addToWishlist,
  removeFromWishlist,
} from './wishlist';

vi.mock('./client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('wishlist API module', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getWishlistIds', () => {
    it('sends GET /wishlist/ids and returns data', async () => {
      apiClient.get.mockResolvedValueOnce({ data: [1, 2, 3] });
      const result = await getWishlistIds();
      expect(apiClient.get).toHaveBeenCalledWith('/wishlist/ids');
      expect(result).toEqual([1, 2, 3]);
    });
  });

  describe('getWishlist', () => {
    it('sends GET /wishlist and returns data', async () => {
      const mockList = [{ id: 1, name: 'Item 1' }];
      apiClient.get.mockResolvedValueOnce({ data: mockList });
      const result = await getWishlist();
      expect(apiClient.get).toHaveBeenCalledWith('/wishlist');
      expect(result).toEqual(mockList);
    });
  });

  describe('addToWishlist', () => {
    it('sends POST /wishlist/{productId} and returns data', async () => {
      apiClient.post.mockResolvedValueOnce({ data: { id: 5 } });
      const result = await addToWishlist(5);
      expect(apiClient.post).toHaveBeenCalledWith('/wishlist/5');
      expect(result).toEqual({ id: 5 });
    });
  });

  describe('removeFromWishlist', () => {
    it('sends DELETE /wishlist/{productId} and returns data', async () => {
      apiClient.delete.mockResolvedValueOnce({ data: null });
      const result = await removeFromWishlist(5);
      expect(apiClient.delete).toHaveBeenCalledWith('/wishlist/5');
      expect(result).toBeNull();
    });
  });
});
