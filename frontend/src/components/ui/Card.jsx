import React from 'react';
import cn from '../../utils/cn';

export default function Card({
  children,
  hover = false,
  className = '',
  ...rest
}) {
  return (
    <div
      className={cn(
        'bg-white rounded-2xl border border-slate-200/80 shadow-xs',
        hover && 'transition-all duration-200 hover:shadow-md hover:-translate-y-0.5',
        className
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
