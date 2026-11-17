import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { getHomeRecommendations } from '../api/recommendations';

export default function useHomeRecommendations() {
  const { user, status } = useAuth();
  const authKey = status === 'authenticated' && user?.id != null ? user.id : 'guest';
  const enabled = status !== 'loading';

  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(enabled));
  const [lastLoadedAt, setLastLoadedAt] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [trigger, setTrigger] = useState(0);

  const prevAuthKeyRef = useRef(authKey);
  const prevEnabledRef = useRef(enabled);
  const latestIdRef = useRef(0);

  if (authKey !== prevAuthKeyRef.current || enabled !== prevEnabledRef.current) {
    prevAuthKeyRef.current = authKey;
    prevEnabledRef.current = enabled;
    if (enabled) {
      setLoading(true);
      setError(null);
    } else {
      setLoading(false);
    }
  }

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setTrigger((c) => c + 1);
  }, []);

  const quietReload = useCallback(async () => {
    if (!enabled) return;
    const currentId = ++latestIdRef.current;
    setIsRefreshing(true);
    try {
      const result = await getHomeRecommendations();
      if (currentId === latestIdRef.current) {
        setData(result);
        setError(null);
        setLastLoadedAt(Date.now());
      }
    } catch {
      // In quiet reload, keep existing visible data
    } finally {
      if (currentId === latestIdRef.current) {
        setIsRefreshing(false);
      }
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;

    let active = true;
    const currentId = ++latestIdRef.current;

    Promise.resolve()
      .then(() => getHomeRecommendations())
      .then((result) => {
        if (active && currentId === latestIdRef.current) {
          setData(result);
          setError(null);
          setLoading(false);
          setLastLoadedAt(Date.now());
        }
      })
      .catch((err) => {
        if (active && currentId === latestIdRef.current) {
          setError(err);
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authKey, enabled, trigger]);

  return {
    data,
    loading,
    error,
    reload,
    quietReload,
    lastLoadedAt,
    isRefreshing,
  };
}
