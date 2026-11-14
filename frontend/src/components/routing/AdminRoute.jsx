import React, { useEffect, useRef } from 'react';
import { Navigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../ui/Toast';
import Spinner from '../ui/Spinner';

export default function AdminRoute() {
  const { user, status } = useAuth();
  const location = useLocation();
  const toast = useToast();
  const alertedRef = useRef(false);

  const isNonAdmin = status === 'authenticated' && user?.role !== 'ADMIN';

  useEffect(() => {
    if (isNonAdmin && !alertedRef.current) {
      alertedRef.current = true;
      toast.error("You don't have access to that page.");
    }
  }, [isNonAdmin, toast]);

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Spinner size="lg" className="text-indigo-600" />
      </div>
    );
  }

  if (status === 'guest') {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (isNonAdmin) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
