import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient from './client';
import { sendEvent } from './events';

vi.mock('./client', () => ({
  default: {
    post: vi.fn(),
  },
}));

describe('events API module', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls POST /events with productId and type', async () => {
    apiClient.post.mockResolvedValueOnce({ data: '' });

    const result = await sendEvent(42, 'VIEW');

    expect(apiClient.post).toHaveBeenCalledWith('/events', {
      productId: 42,
      type: 'VIEW',
    });
    expect(result).toBe('');
  });

  it('calls POST /events for CART type', async () => {
    apiClient.post.mockResolvedValueOnce({ data: '' });

    await sendEvent(99, 'CART');

    expect(apiClient.post).toHaveBeenCalledWith('/events', {
      productId: 99,
      type: 'CART',
    });
  });

  it('calls POST /events for WISHLIST type', async () => {
    apiClient.post.mockResolvedValueOnce({ data: '' });

    await sendEvent(105, 'WISHLIST');

    expect(apiClient.post).toHaveBeenCalledWith('/events', {
      productId: 105,
      type: 'WISHLIST',
    });
  });
});
