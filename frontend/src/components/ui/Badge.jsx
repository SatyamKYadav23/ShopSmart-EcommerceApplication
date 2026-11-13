import React from 'react';
import cn from '../../utils/cn';

const variantClasses = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  primary: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  success: 'bg-green-50 text-green-700 border-green-200',
  warning: 'bg-amber-50 text-amber-700 border-amber-200',
  danger: 'bg-red-50 text-red-700 border-red-200',
};

const sizeClasses = {
  sm: 'px-2 py-0.5 text-xs font-medium rounded-md',
  md: 'px-2.5 py-1 text-xs font-semibold rounded-lg',
};

export default function Badge({
  children,
  variant = 'neutral',
  size = 'md',
  className = '',
  ...rest
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center border leading-none select-none tracking-wide',
        variantClasses[variant] || variantClasses.neutral,
        sizeClasses[size] || sizeClasses.md,
        className
      )}
      {...rest}
    >
      {children}
    </span>
  );
}
