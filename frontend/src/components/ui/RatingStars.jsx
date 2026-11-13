import React, { useState } from 'react';
import { Star } from 'lucide-react';
import cn from '../../utils/cn';

const sizeMap = {
  sm: 'w-3.5 h-3.5',
  md: 'w-4 h-4',
  lg: 'w-5 h-5',
};

function SingleStar({ fillPercent, sizeClass }) {
  const roundedPercent = Math.max(0, Math.min(100, Math.round(fillPercent)));

  if (roundedPercent === 100) {
    return (
      <Star
        className={cn(sizeClass, 'fill-amber-400 text-amber-400 shrink-0')}
        aria-hidden="true"
      />
    );
  }

  if (roundedPercent === 0) {
    return (
      <Star
        className={cn(sizeClass, 'text-slate-200 fill-slate-100 shrink-0')}
        aria-hidden="true"
      />
    );
  }

  // Fractional star with clip-path
  return (
    <div className={cn('relative shrink-0', sizeClass)} aria-hidden="true">
      <Star
        className={cn('absolute inset-0 w-full h-full text-slate-200 fill-slate-100')}
      />
      <div
        className="absolute inset-0 overflow-hidden"
        style={{ width: `${roundedPercent}%` }}
      >
        <Star
          className={cn('w-full h-full fill-amber-400 text-amber-400')}
          style={{ width: sizeClass.includes('w-3.5') ? '14px' : sizeClass.includes('w-5') ? '20px' : '16px' }}
        />
      </div>
    </div>
  );
}

export default function RatingStars({
  value = 0,
  count,
  size = 'md',
  interactive = false,
  onChange,
  className = '',
}) {
  const [hoverValue, setHoverValue] = useState(null);
  const sizeClass = sizeMap[size] || sizeMap.md;
  const displayValue = hoverValue !== null ? hoverValue : value;

  const handleKeyDown = (e, star) => {
    if (!interactive || !onChange) return;

    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = Math.min(5, (value || 0) + 1);
      onChange(next);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      const prev = Math.max(1, (value || 0) - 1);
      onChange(prev);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onChange(star);
    }
  };

  if (interactive) {
    return (
      <div
        role="radiogroup"
        aria-label="Rating"
        className={cn('inline-flex items-center gap-1 select-none', className)}
        onMouseLeave={() => setHoverValue(null)}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const isFilled = displayValue >= star;
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={Math.round(value) === star}
              aria-label={`${star} out of 5 stars`}
              tabIndex={Math.round(value) === star || (value === 0 && star === 1) ? 0 : -1}
              onClick={() => onChange?.(star)}
              onMouseEnter={() => setHoverValue(star)}
              onKeyDown={(e) => handleKeyDown(e, star)}
              className={cn(
                'p-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 transition-transform hover:scale-110',
                isFilled ? 'text-amber-400 fill-amber-400' : 'text-slate-300 fill-slate-100'
              )}
            >
              <Star
                className={cn(sizeClass, isFilled ? 'fill-amber-400 text-amber-400' : 'fill-slate-100 text-slate-300')}
                aria-hidden="true"
              />
            </button>
          );
        })}
        {count !== undefined && (
          <span className="text-xs text-slate-500 font-medium ml-1">
            ({count})
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={cn('inline-flex items-center gap-1 select-none', className)}
      aria-label={`${value} out of 5 stars`}
    >
      <div className="inline-flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => {
          let fillPercent = 0;
          if (value >= star) {
            fillPercent = 100;
          } else if (value > star - 1) {
            fillPercent = (value - (star - 1)) * 100;
          }
          return (
            <SingleStar
              key={star}
              fillPercent={fillPercent}
              sizeClass={sizeClass}
            />
          );
        })}
      </div>
      {count !== undefined && (
        <span className="text-xs text-slate-500 font-medium ml-1">
          ({count})
        </span>
      )}
    </div>
  );
}
