import { useState, useEffect, useRef, useCallback } from 'react';

export default function useFetch(fetcher, deps = [], { enabled = true } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(enabled));
  const [reloadTrigger, setReloadTrigger] = useState(0);

  const latestIdRef = useRef(0);
  const prevDepsRef = useRef(deps);
  const prevEnabledRef = useRef(enabled);

  // Check if deps or enabled changed during render to set loading flag immediately
  const depsChanged =
    deps.length !== prevDepsRef.current.length ||
    deps.some((dep, i) => !Object.is(dep, prevDepsRef.current[i]));

  if (depsChanged || enabled !== prevEnabledRef.current) {
    prevDepsRef.current = deps;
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
    setReloadTrigger((c) => c + 1);
  }, []);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let active = true;
    const currentId = ++latestIdRef.current;

    Promise.resolve()
      .then(() => fetcher())
      .then((result) => {
        if (active && currentId === latestIdRef.current) {
          setData(result);
          setError(null);
          setLoading(false);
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
  }, [enabled, reloadTrigger, ...deps]);

  return { data, error, loading, reload };
}
