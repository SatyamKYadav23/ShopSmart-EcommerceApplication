import { useEffect, useRef } from 'react';

/**
 * Refetches data on tab visibility change or window focus when data is stale.
 *
 * @param {Function} reload - Callback to refetch data.
 * @param {number|null} lastLoadedAt - Timestamp in ms when data was last loaded.
 * @param {number} [staleMs=120000] - Threshold in ms before data is considered stale (default 2 mins).
 * @param {boolean} [isLoading=false] - Whether a fetch is currently in progress.
 */
export default function useRefetchOnFocus(reload, lastLoadedAt, staleMs = 120000, isLoading = false) {
  // Support options object signature if passed as first or second arg
  let actualReload = reload;
  let actualLastLoadedAt = lastLoadedAt;
  let actualStaleMs = staleMs;
  let actualIsLoading = isLoading;

  if (typeof reload === 'object' && reload !== null) {
    actualReload = reload.reload;
    actualLastLoadedAt = reload.lastLoadedAt;
    actualStaleMs = reload.staleMs ?? 120000;
    actualIsLoading = reload.isLoading ?? false;
  } else if (typeof lastLoadedAt === 'object' && lastLoadedAt !== null) {
    actualLastLoadedAt = lastLoadedAt.lastLoadedAt;
    actualStaleMs = lastLoadedAt.staleMs ?? 120000;
    actualIsLoading = lastLoadedAt.isLoading ?? false;
  }

  const reloadRef = useRef(actualReload);
  const lastLoadedAtRef = useRef(actualLastLoadedAt);
  const staleMsRef = useRef(actualStaleMs);
  const isLoadingRef = useRef(actualIsLoading);
  const lastTriggeredAtRef = useRef(0);

  useEffect(() => {
    reloadRef.current = actualReload;
    lastLoadedAtRef.current = actualLastLoadedAt;
    staleMsRef.current = actualStaleMs;
    isLoadingRef.current = actualIsLoading;
  });

  useEffect(() => {
    function checkAndReload() {
      // 1. Skip if document is hidden
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }

      // 2. Skip if loading is running
      if (isLoadingRef.current) {
        return;
      }

      // 3. Skip if no timestamp exists
      const timestamp = lastLoadedAtRef.current;
      if (!timestamp || typeof timestamp !== 'number') {
        return;
      }

      // 4. Skip if data is fresh
      const now = Date.now();
      const elapsed = now - timestamp;
      if (elapsed < staleMsRef.current) {
        return;
      }

      // 5. Debounce rapid simultaneous focus & visibilitychange events (within 500ms)
      if (now - lastTriggeredAtRef.current < 500) {
        return;
      }
      lastTriggeredAtRef.current = now;

      if (typeof reloadRef.current === 'function') {
        reloadRef.current();
      }
    }

    const onVisibilityChange = () => {
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
        checkAndReload();
      }
    };

    const onFocus = () => {
      checkAndReload();
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', onFocus);
    }

    return () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', onFocus);
      }
    };
  }, []);
}
