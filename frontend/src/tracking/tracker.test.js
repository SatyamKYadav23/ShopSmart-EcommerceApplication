import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { trackEvent, resetTracker } from './tracker';
import * as eventsApi from '../api/events';
import { TOKEN_KEY } from '../utils/constants';

vi.mock('../api/events', () => ({
  sendEvent: vi.fn(),
}));

describe('tracker module (trackEvent & resetTracker)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetTracker();
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sends event for an authenticated user with valid params', () => {
    localStorage.setItem(TOKEN_KEY, 'test-token');
    eventsApi.sendEvent.mockResolvedValueOnce({});

    const result = trackEvent(42, 'VIEW');

    expect(result).toBeUndefined();
    expect(eventsApi.sendEvent).toHaveBeenCalledWith(42, 'VIEW');
  });

  it('sends nothing without an auth token in localStorage', () => {
    localStorage.removeItem(TOKEN_KEY);

    trackEvent(42, 'VIEW');
    trackEvent(42, 'CART');
    trackEvent(42, 'WISHLIST');

    expect(eventsApi.sendEvent).not.toHaveBeenCalled();
  });

  it('rejects bad ids without calling sendEvent', () => {
    localStorage.setItem(TOKEN_KEY, 'test-token');

    const badIds = [0, -1, -42, 1.5, '42', null, undefined, NaN, true, false, {}, []];
    badIds.forEach((badId) => {
      trackEvent(badId, 'VIEW');
    });

    expect(eventsApi.sendEvent).not.toHaveBeenCalled();
  });

  it('rejects bad types without calling sendEvent', () => {
    localStorage.setItem(TOKEN_KEY, 'test-token');

    const badTypes = ['PURCHASE', 'view', 'cart', 'wishlist', 'CLICK', '', null, undefined];
    badTypes.forEach((badType) => {
      trackEvent(42, badType);
    });

    expect(eventsApi.sendEvent).not.toHaveBeenCalled();
  });

  it('never throws even when sendEvent rejects asynchronously', async () => {
    localStorage.setItem(TOKEN_KEY, 'test-token');
    eventsApi.sendEvent.mockRejectedValueOnce(new Error('Network failure'));

    expect(() => {
      const res = trackEvent(42, 'CART');
      expect(res).toBeUndefined();
    }).not.toThrow();
  });

  it('never throws even when sendEvent throws synchronously', () => {
    localStorage.setItem(TOKEN_KEY, 'test-token');
    eventsApi.sendEvent.mockImplementationOnce(() => {
      throw new Error('Sync error');
    });

    expect(() => {
      const res = trackEvent(42, 'CART');
      expect(res).toBeUndefined();
    }).not.toThrow();
  });

  it('dedupes VIEW within 30 minutes, allows different product, and allows after 30 mins', () => {
    vi.useFakeTimers();
    localStorage.setItem(TOKEN_KEY, 'test-token');
    eventsApi.sendEvent.mockResolvedValue({});

    // First call: succeeds
    trackEvent(101, 'VIEW');
    expect(eventsApi.sendEvent).toHaveBeenCalledTimes(1);
    expect(eventsApi.sendEvent).toHaveBeenCalledWith(101, 'VIEW');

    // Immediate second call for same product: skipped
    trackEvent(101, 'VIEW');
    expect(eventsApi.sendEvent).toHaveBeenCalledTimes(1);

    // Call after 15 minutes: still within 30 minutes, skipped
    vi.advanceTimersByTime(15 * 60 * 1000);
    trackEvent(101, 'VIEW');
    expect(eventsApi.sendEvent).toHaveBeenCalledTimes(1);

    // Different product: allowed
    trackEvent(202, 'VIEW');
    expect(eventsApi.sendEvent).toHaveBeenCalledTimes(2);
    expect(eventsApi.sendEvent).toHaveBeenCalledWith(202, 'VIEW');

    // Advance by another 16 minutes (total 31 minutes since product 101 first viewed)
    vi.advanceTimersByTime(16 * 60 * 1000);
    trackEvent(101, 'VIEW');
    expect(eventsApi.sendEvent).toHaveBeenCalledTimes(3);
    expect(eventsApi.sendEvent).toHaveBeenLastCalledWith(101, 'VIEW');
  });

  it('never dedupes WISHLIST and CART', () => {
    localStorage.setItem(TOKEN_KEY, 'test-token');
    eventsApi.sendEvent.mockResolvedValue({});

    trackEvent(101, 'CART');
    trackEvent(101, 'CART');
    trackEvent(101, 'WISHLIST');
    trackEvent(101, 'WISHLIST');

    expect(eventsApi.sendEvent).toHaveBeenCalledTimes(4);
  });

  it('resetTracker clears the dedupe memory', () => {
    localStorage.setItem(TOKEN_KEY, 'test-token');
    eventsApi.sendEvent.mockResolvedValue({});

    trackEvent(101, 'VIEW');
    expect(eventsApi.sendEvent).toHaveBeenCalledTimes(1);

    // Duplicate skipped
    trackEvent(101, 'VIEW');
    expect(eventsApi.sendEvent).toHaveBeenCalledTimes(1);

    // Clear dedupe memory
    resetTracker();

    // Now product 101 is allowed again immediately
    trackEvent(101, 'VIEW');
    expect(eventsApi.sendEvent).toHaveBeenCalledTimes(2);
  });
});
