import { useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';

export default function useRequireAuth() {
  const { isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const requireAuth = useCallback(
    (action, message = 'Please log in to continue.') => {
      if (isAuthenticated) {
        return action?.();
      }
      toast.info(message);
      navigate('/login', {
        state: {
          from: {
            pathname: location.pathname,
            search: location.search,
          },
        },
      });
    },
    [isAuthenticated, toast, navigate, location.pathname, location.search]
  );

  return requireAuth;
}
