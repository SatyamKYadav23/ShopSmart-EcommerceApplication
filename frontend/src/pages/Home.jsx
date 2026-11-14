import React, { useState, useEffect, useCallback } from 'react';
import { ShoppingBag, RefreshCw, CheckCircle2, AlertCircle, LogOut } from 'lucide-react';
import { getPing } from '../api/health';
import { useAuth } from '../context/AuthContext';
import Button from '../components/ui/Button';

export default function Home() {
  const [status, setStatus] = useState('loading'); // 'loading' | 'success' | 'error'
  const [apiData, setApiData] = useState(null);
  const { user, isAuthenticated, logout } = useAuth();

  const checkHealth = useCallback(async () => {
    setStatus('loading');
    try {
      const data = await getPing();
      setApiData(data);
      setStatus('success');
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    getPing()
      .then((data) => {
        if (!ignore) {
          setApiData(data);
          setStatus('success');
        }
      })
      .catch(() => {
        if (!ignore) {
          setStatus('error');
        }
      });
    return () => {
      ignore = true;
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-4 py-12">
      <div className="max-w-md w-full text-center space-y-8">
        <div className="space-y-3">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 mb-2 shadow-sm">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-indigo-600">
            ShopSmart
          </h1>
          <p className="text-lg text-slate-600 font-medium">
            Shopping that knows you.
          </p>
        </div>

        {/* Auth status block */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          {isAuthenticated && user ? (
            <div className="space-y-4">
              <p className="text-sm font-medium text-slate-800">
                Signed in as <span className="font-semibold text-slate-900">{user.name}</span> ({user.role})
              </p>
              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<LogOut className="w-4 h-4" />}
                  onClick={logout}
                >
                  Logout
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                You are browsing as a guest
              </p>
              <div className="flex items-center justify-center gap-3">
                <Button to="/login" variant="primary" size="sm">
                  Sign in
                </Button>
                <Button to="/register" variant="secondary" size="sm">
                  Register
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* API Connection Status */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 flex flex-col items-center justify-center min-h-[120px]">
          {status === 'loading' && (
            <div className="flex items-center justify-center space-x-2.5 text-slate-600 animate-pulse">
              <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
              <span className="text-sm font-medium">Checking API...</span>
            </div>
          )}

          {status === 'success' && (
            <div className="flex flex-col items-center space-y-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-green-50 text-green-700 border border-green-200">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>API connected</span>
              </div>
              <div className="text-xs text-slate-500 space-y-1">
                <p>
                  <span className="font-medium text-slate-700">Service:</span> {apiData?.service}
                </p>
                <p>
                  <span className="font-medium text-slate-700">Server time:</span> {apiData?.time}
                </p>
              </div>
            </div>
          )}

          {status === 'error' && (
            <div className="flex flex-col items-center space-y-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>API unreachable</span>
              </div>
              <button
                type="button"
                onClick={checkHealth}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors shadow-sm cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
