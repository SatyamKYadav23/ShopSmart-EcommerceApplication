import React from 'react';
import { formatCurrency } from '../../utils/format';
import cn from '../../utils/cn';

const sizeMap = {
  sm: 'text-sm font-semibold',
  md: 'text-base font-bold',
  lg: 'text-xl font-bold',
  xl: 'text-2xl font-extrabold',
};

const originalSizeMap = {
  sm: 'text-xs',
  md: 'text-xs',
  lg: 'text-sm',
  xl: 'text-base',
};

export default function PriceTag({
  value,
  originalPrice,
  size = 'md',
  className = '',
  ...rest
}) {
  const currentFormatted = formatCurrency(value);
  const originalFormatted = originalPrice ? formatCurrency(originalPrice) : null;

  return (
    <div
      className={cn('inline-flex items-baseline gap-2 tabular-nums', className)}
      {...rest}
    >
      <span className={cn('text-slate-900', sizeMap[size] || sizeMap.md)}>
        {currentFormatted}
      </span>
      {originalFormatted && (
        <span
          className={cn(
            'line-through text-slate-400 font-normal',
            originalSizeMap[size] || originalSizeMap.md
          )}
        >
          {originalFormatted}
        </span>
      )}
    </div>
  );
}
