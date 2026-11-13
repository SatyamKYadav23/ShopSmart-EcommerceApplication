import React from 'react';
import cn from '../../utils/cn';
import Skeleton from './Skeleton';

export default function SkeletonText({ lines = 3, className = '', ...rest }) {
  const lineArray = Array.from({ length: Math.max(1, lines) });

  return (
    <div className={cn('space-y-2', className)} aria-hidden="true" {...rest}>
      {lineArray.map((_, index) => (
        <Skeleton
          key={index}
          className={cn(
            'h-3.5',
            index === lineArray.length - 1 && lineArray.length > 1 ? 'w-2/3' : 'w-full'
          )}
        />
      ))}
    </div>
  );
}
