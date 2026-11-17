import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient from './client';
import {
  getHomeRecommendations,
  getTrending,
  getNewArrivals,
  getSimilar,
} from './recommendations';

vi.mock('./client', () => ({
  default: {
    get: vi.fn(),
  },
}));

describe('recommendations API module', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getHomeRecommendations', () => {
    it('sends GET /recommendations/home and returns data', async () => {
      const mockData = {
        personalized: true,
        sections: [
          { key: 'RECOMMENDED_FOR_YOU', title: 'Recommended for You', items: [] },
        ],
      };
      apiClient.get.mockResolvedValueOnce({ data: mockData });

      const result = await getHomeRecommendations();

      expect(apiClient.get).toHaveBeenCalledWith('/recommendations/home');
      expect(result).toEqual(mockData);
    });
  });

  describe('getTrending', () => {
    it('sends GET /recommendations/trending with default limit 12', async () => {
      const mockData = [{ id: 1, name: 'Trending Item' }];
      apiClient.get.mockResolvedValueOnce({ data: mockData });

      const result = await getTrending();

      expect(apiClient.get).toHaveBeenCalledWith('/recommendations/trending', {
        params: { limit: 12 },
      });
      expect(result).toEqual(mockData);
    });

    it('sends GET /recommendations/trending with custom limit', async () => {
      const mockData = [{ id: 1, name: 'Trending Item' }];
      apiClient.get.mockResolvedValueOnce({ data: mockData });

      const result = await getTrending(5);

      expect(apiClient.get).toHaveBeenCalledWith('/recommendations/trending', {
        params: { limit: 5 },
      });
      expect(result).toEqual(mockData);
    });
  });

  describe('getNewArrivals', () => {
    it('sends GET /recommendations/new-arrivals with default limit 12', async () => {
      const mockData = [{ id: 2, name: 'New Item' }];
      apiClient.get.mockResolvedValueOnce({ data: mockData });

      const result = await getNewArrivals();

      expect(apiClient.get).toHaveBeenCalledWith('/recommendations/new-arrivals', {
        params: { limit: 12 },
      });
      expect(result).toEqual(mockData);
    });

    it('sends GET /recommendations/new-arrivals with custom limit', async () => {
      const mockData = [{ id: 2, name: 'New Item' }];
      apiClient.get.mockResolvedValueOnce({ data: mockData });

      const result = await getNewArrivals(24);

      expect(apiClient.get).toHaveBeenCalledWith('/recommendations/new-arrivals', {
        params: { limit: 24 },
      });
      expect(result).toEqual(mockData);
    });
  });

  describe('getSimilar', () => {
    it('sends GET /recommendations/similar/{productId} with default limit 8', async () => {
      const mockData = [{ id: 3, name: 'Similar Item' }];
      apiClient.get.mockResolvedValueOnce({ data: mockData });

      const result = await getSimilar(42);

      expect(apiClient.get).toHaveBeenCalledWith('/recommendations/similar/42', {
        params: { limit: 8 },
      });
      expect(result).toEqual(mockData);
    });

    it('sends GET /recommendations/similar/{productId} with custom limit', async () => {
      const mockData = [{ id: 3, name: 'Similar Item' }];
      apiClient.get.mockResolvedValueOnce({ data: mockData });

      const result = await getSimilar(42, 16);

      expect(apiClient.get).toHaveBeenCalledWith('/recommendations/similar/42', {
        params: { limit: 16 },
      });
      expect(result).toEqual(mockData);
    });
  });
});
