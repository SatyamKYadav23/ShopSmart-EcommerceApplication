import React from 'react';
import cn from '../../utils/cn';

export default function Skeleton({ className = '', ...rest }) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse bg-slate-200 rounded-xl', className)}
      {...rest}
    />
  );
}
