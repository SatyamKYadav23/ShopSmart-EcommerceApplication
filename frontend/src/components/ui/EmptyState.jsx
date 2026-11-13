import React from 'react';
import cn from '../../utils/cn';

export default function EmptyState({
  icon,
  title,
  description,
  action,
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
      {icon && (
        <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4 shadow-xs">
          {icon}
        </div>
      )}
      {title && (
        <h3 className="text-lg font-semibold text-slate-900 mb-1.5">
          {title}
        </h3>
      )}
      {description && (
        <p className="text-sm text-slate-500 max-w-sm mb-6 leading-relaxed">
          {description}
        </p>
      )}
      {action && <div>{action}</div>}
    </div>
  );
}
