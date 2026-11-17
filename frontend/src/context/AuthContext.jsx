import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import { me, login as apiLogin, register as apiRegister } from '../api/auth';
import { TOKEN_KEY } from '../utils/constants';
import { useToast } from '../components/ui/Toast';
import { resetTracker } from '../tracking/tracker';

const AuthContext = createContext(null);

// eslint-disable-next-line react-refresh/only-export-components, react/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(() => (typeof window !== 'undefined' && localStorage.getItem(TOKEN_KEY) ? 'loading' : 'guest'));
  const toast = useToast();

  const statusRef = useRef(status);
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    let ignore = false;
    const token = typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
    if (!token) {
      return;
    }

    me()
      .then((userData) => {
        if (!ignore) {
          setUser(userData);
          setStatus('authenticated');
        }
      })
      .catch(() => {
        if (!ignore) {
          localStorage.removeItem(TOKEN_KEY);
          setUser(null);
          setStatus('guest');
        }
      });

    return () => {
      ignore = true;
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await apiLogin({ email, password });
    if (data?.token) {
      localStorage.setItem(TOKEN_KEY, data.token);
    }
    setUser(data.user);
    setStatus('authenticated');
    return data;
  }, []);

  const register = useCallback(async (name, email, password) => {
    const data = await apiRegister({ name, email, password });
    if (data?.token) {
      localStorage.setItem(TOKEN_KEY, data.token);
    }
    setUser(data.user);
    setStatus('authenticated');
    return data;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
    setStatus('guest');
    resetTracker();
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      const wasAuthenticated = statusRef.current === 'authenticated';
      setUser(null);
      setStatus('guest');
      resetTracker();
      if (wasAuthenticated) {
        toast.info('Your session expired. Please log in again.');
      }
    };

    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('auth:unauthorized', handleUnauthorized);
    };
  }, [toast]);

  const value = {
    user,
    status,
    isAuthenticated: status === 'authenticated',
    isLoading: status === 'loading',
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
