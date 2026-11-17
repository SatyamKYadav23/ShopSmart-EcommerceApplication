import { sendEvent } from '../api/events';
import { TOKEN_KEY } from '../utils/constants';

const DEDUPE_WINDOW_MS = 30 * 60 * 1000; // 30 minutes
const viewTimestamps = new Map();
const VALID_TYPES = new Set(['VIEW', 'WISHLIST', 'CART']);

export function trackEvent(productId, type) {
  try {
    if (typeof productId !== 'number' || !Number.isInteger(productId) || productId <= 0) {
      return;
    }

    if (!VALID_TYPES.has(type)) {
      return;
    }

    let token = null;
    try {
      token = typeof window !== 'undefined' && window.localStorage ? localStorage.getItem(TOKEN_KEY) : null;
    } catch {
      return;
    }

    if (!token) {
      return;
    }

    if (type === 'VIEW') {
      const now = Date.now();
      const lastView = viewTimestamps.get(productId);
      if (lastView && now - lastView < DEDUPE_WINDOW_MS) {
        return;
      }
      viewTimestamps.set(productId, now);
    }

    const promise = sendEvent(productId, type);
    if (promise && typeof promise.catch === 'function') {
      promise.catch(() => {});
    }
  } catch {
    // Swallow every error silently: no toast, no console output, no retry, no state change
  }
}

export function resetTracker() {
  viewTimestamps.clear();
}
