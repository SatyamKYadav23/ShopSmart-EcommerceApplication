import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import cn from '../../utils/cn';

const ToastContext = createContext(null);

// eslint-disable-next-line react-refresh/only-export-components, react/only-export-components
export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}

const icons = {
  success: <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />,
  error: <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />,
  info: <Info className="w-5 h-5 text-indigo-600 shrink-0" />,
};

const borderClasses = {
  success: 'border-green-200 bg-white text-slate-900',
  error: 'border-red-200 bg-white text-slate-900',
  info: 'border-indigo-200 bg-white text-slate-900',
};

function ToastItem({ toast, onDismiss }) {
  const { id, type, message, duration } = toast;
  const remainingTimeRef = useRef(duration);
  const startTimeRef = useRef(0);
  const timerRef = useRef(null);

  const startTimer = useCallback(() => {
    startTimeRef.current = Date.now();
    timerRef.current = setTimeout(() => {
      onDismiss(id);
    }, remainingTimeRef.current);
  }, [id, onDismiss]);

  const pauseTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      remainingTimeRef.current -= Date.now() - startTimeRef.current;
    }
  }, []);

  useEffect(() => {
    startTimer();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [startTimer]);

  const handleMouseEnter = () => {
    pauseTimer();
  };

  const handleMouseLeave = () => {
    startTimer();
  };

  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      aria-live={type === 'error' ? 'assertive' : 'polite'}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={cn(
        'pointer-events-auto flex items-center gap-3 w-full max-w-sm sm:max-w-md p-4 rounded-xl border shadow-lg',
        'animate-in fade-in slide-in-from-bottom-2 duration-150',
        borderClasses[type] || borderClasses.info
      )}
    >
      {icons[type] || icons.info}
      <p className="text-sm font-medium text-slate-800 flex-1 leading-snug break-words">
        {message}
      </p>
      <button
        type="button"
        onClick={() => onDismiss(id)}
        aria-label="Close"
        className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((type, message) => {
    const id = Date.now() + Math.random().toString(36).slice(2, 7);
    const duration = type === 'error' ? 6000 : 4000;
    const newToast = { id, type, message, duration };

    setToasts((prev) => {
      const next = [...prev, newToast];
      if (next.length > 4) {
        return next.slice(-4);
      }
      return next;
    });
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toastApi = useMemo(
    () => ({
      success: (msg) => addToast('success', msg),
      error: (msg) => addToast('error', msg),
      info: (msg) => addToast('info', msg),
    }),
    [addToast]
  );

  return (
    <ToastContext.Provider value={toastApi}>
      {children}
      {typeof document !== 'undefined' &&
        createPortal(
          <div
            aria-live="polite"
            className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:right-4 z-50 flex flex-col items-center sm:items-end gap-2.5 pointer-events-none"
          >
            {toasts.map((toast) => (
              <ToastItem
                key={toast.id}
                toast={toast}
                onDismiss={dismissToast}
              />
            ))}
          </div>,
          document.body
        )}
    </ToastContext.Provider>
  );
}

export default function Toast({ toast, onDismiss }) {
  return <ToastItem toast={toast} onDismiss={onDismiss} />;
}
