import { useCallback, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { trackEvent } from '../tracking/tracker';

export function useTrackEvent() {
  const { isAuthenticated } = useAuth();
  const isAuthRef = useRef(isAuthenticated);

  useEffect(() => {
    isAuthRef.current = isAuthenticated;
  }, [isAuthenticated]);

  const track = useCallback((productId, type) => {
    if (isAuthRef.current) {
      trackEvent(productId, type);
    }
  }, []);

  return track;
}

export default useTrackEvent;
