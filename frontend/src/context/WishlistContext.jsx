import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getWishlistIds,
  addToWishlist,
  removeFromWishlist,
} from '../api/wishlist';
import { useAuth } from './AuthContext';
import { useToast } from '../components/ui/Toast';
import { getErrorMessage } from '../utils/errors';
import useTrackEvent from '../hooks/useTrackEvent';

const WishlistContext = createContext(null);

// eslint-disable-next-line react-refresh/only-export-components, react/only-export-components
export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return context;
}

export function WishlistProvider({ children }) {
  const [wishlistIds, setWishlistIds] = useState(() => new Set());
  const [loading, setLoading] = useState(false);
  const { isAuthenticated } = useAuth();
  const [prevAuth, setPrevAuth] = useState(isAuthenticated);
  const toast = useToast();
  const navigate = useNavigate();
  const track = useTrackEvent();

  if (isAuthenticated !== prevAuth) {
    setPrevAuth(isAuthenticated);
    if (!isAuthenticated) {
      setWishlistIds(new Set());
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!isAuthenticated) return;
    let ignore = false;

    getWishlistIds()
      .then((ids) => {
        if (!ignore && Array.isArray(ids)) {
          setWishlistIds(new Set(ids.map(Number)));
          setLoading(false);
        }
      })
      .catch(() => {
        if (!ignore) {
          setWishlistIds(new Set());
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [isAuthenticated]);

  const isWishlisted = useCallback(
    (productId) => {
      if (productId === null || productId === undefined) return false;
      return wishlistIds.has(Number(productId));
    },
    [wishlistIds]
  );

  const toggle = useCallback(
    async (productId) => {
      const id = Number(productId);
      if (!isAuthenticated) {
        toast.info('Log in to save items to your wishlist.');
        navigate('/login');
        return;
      }

      const wasWishlisted = wishlistIds.has(id);

      // Optimistically update
      setWishlistIds((prev) => {
        const next = new Set(prev);
        if (wasWishlisted) {
          next.delete(id);
        } else {
          next.add(id);
        }
        return next;
      });

      try {
        if (wasWishlisted) {
          await removeFromWishlist(id);
        } else {
          await addToWishlist(id);
          try {
            track(id, 'WISHLIST');
          } catch {
            // fire-and-forget
          }
        }
      } catch (error) {
        // Rollback
        setWishlistIds((prev) => {
          const next = new Set(prev);
          if (wasWishlisted) {
            next.add(id);
          } else {
            next.delete(id);
          }
          return next;
        });
        toast.error(getErrorMessage(error));
        throw error;
      }
    },
    [isAuthenticated, wishlistIds, toast, navigate, track]
  );

  const value = useMemo(
    () => ({
      wishlistIds,
      loading,
      isWishlisted,
      toggle,
    }),
    [wishlistIds, loading, isWishlisted, toggle]
  );

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  );
}
