import React from 'react';
import cn from '../../utils/cn';

const sizeMap = {
  sm: 'w-4 h-4 border-2',
  md: 'w-5 h-5 border-2',
  lg: 'w-8 h-8 border-3',
};

export default function Spinner({ size = 'md', className = '', ...rest }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn(
        'inline-block animate-spin rounded-full border-solid border-current border-t-transparent',
        sizeMap[size] || sizeMap.md,
        className
      )}
      {...rest}
    >
      <span className="sr-only">Loading...</span>
    </span>
  );
}
