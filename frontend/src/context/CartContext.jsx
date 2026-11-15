import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import {
  getCart,
  addCartItem,
  updateCartItem,
  removeCartItem,
  clearCart,
} from '../api/cart';
import { useAuth } from './AuthContext';
import { useToast } from '../components/ui/Toast';
import { getErrorMessage } from '../utils/errors';

const EMPTY_CART = { items: [], subtotal: 0, itemCount: 0 };

const CartContext = createContext(null);

// eslint-disable-next-line react-refresh/only-export-components, react/only-export-components
export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}

export function CartProvider({ children }) {
  const [cart, setCart] = useState(EMPTY_CART);
  const [loading, setLoading] = useState(false);
  const { isAuthenticated } = useAuth();
  const [prevAuth, setPrevAuth] = useState(isAuthenticated);
  const toast = useToast();

  if (isAuthenticated !== prevAuth) {
    setPrevAuth(isAuthenticated);
    if (!isAuthenticated) {
      setCart(EMPTY_CART);
      setLoading(false);
    }
  }

  const refreshCart = useCallback(async () => {
    if (!isAuthenticated) {
      setCart(EMPTY_CART);
      return;
    }
    setLoading(true);
    try {
      const data = await getCart();
      setCart(data || EMPTY_CART);
    } catch (error) {
      setCart(EMPTY_CART);
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, toast]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let ignore = false;

    getCart()
      .then((data) => {
        if (!ignore) {
          setCart(data || EMPTY_CART);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!ignore) {
          setCart(EMPTY_CART);
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [isAuthenticated]);

  const addToCart = useCallback(
    async (productId, quantity = 1) => {
      try {
        const updated = await addCartItem(productId, quantity);
        setCart(updated || EMPTY_CART);
        return updated;
      } catch (error) {
        toast.error(getErrorMessage(error));
        throw error;
      }
    },
    [toast]
  );

  const updateItem = useCallback(
    async (itemId, quantity) => {
      try {
        const updated = await updateCartItem(itemId, quantity);
        setCart(updated || EMPTY_CART);
        return updated;
      } catch (error) {
        toast.error(getErrorMessage(error));
        throw error;
      }
    },
    [toast]
  );

  const removeItem = useCallback(
    async (itemId) => {
      try {
        const updated = await removeCartItem(itemId);
        setCart(updated || EMPTY_CART);
        return updated;
      } catch (error) {
        toast.error(getErrorMessage(error));
        throw error;
      }
    },
    [toast]
  );

  const emptyCart = useCallback(async () => {
    try {
      await clearCart();
      setCart(EMPTY_CART);
    } catch (error) {
      toast.error(getErrorMessage(error));
      throw error;
    }
  }, [toast]);

  const value = useMemo(
    () => ({
      cart,
      loading,
      itemCount: cart?.itemCount || 0,
      refreshCart,
      addToCart,
      updateItem,
      removeItem,
      emptyCart,
    }),
    [cart, loading, refreshCart, addToCart, updateItem, removeItem, emptyCart]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
