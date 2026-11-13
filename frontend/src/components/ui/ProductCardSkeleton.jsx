import React from 'react';
import cn from '../../utils/cn';
import Skeleton from './Skeleton';

export default function ProductCardSkeleton({ className = '', ...rest }) {
  return (
    <div
      className={cn(
        'bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col',
        className
      )}
      aria-hidden="true"
      {...rest}
    >
      {/* Square image block */}
      <Skeleton className="w-full aspect-square rounded-xl mb-3.5" />

      {/* Category chip */}
      <Skeleton className="h-3 w-16 rounded-md mb-2" />

      {/* Two text lines */}
      <div className="space-y-1.5 mb-3 flex-1">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>

      {/* Rating stars line */}
      <Skeleton className="h-3.5 w-20 rounded-md mb-3" />

      {/* Price line */}
      <div className="mb-3.5">
        <Skeleton className="h-5 w-24 rounded-md" />
      </div>

      {/* Button line */}
      <Skeleton className="h-9 w-full rounded-xl" />
    </div>
  );
}
