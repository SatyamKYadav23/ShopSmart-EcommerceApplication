import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import cn from '../../utils/cn';
import Button from './Button';

export default function ErrorState({
  message = 'Something went wrong. Please try again.',
  onRetry,
  className = '',
  ...rest
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center p-8 sm:p-12',
        className
      )}
      {...rest}
    >
      <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mb-4 shadow-xs">
        <AlertCircle className="w-7 h-7" />
      </div>
      <h3 className="text-lg font-semibold text-slate-900 mb-1.5">
        Unable to load data
      </h3>
      <p className="text-sm text-slate-500 max-w-sm mb-6 leading-relaxed">
        {message}
      </p>
      {onRetry && (
        <Button
          variant="secondary"
          size="md"
          leftIcon={<RefreshCw className="w-4 h-4" />}
          onClick={onRetry}
        >
          Retry
        </Button>
      )}
    </div>
  );
}
