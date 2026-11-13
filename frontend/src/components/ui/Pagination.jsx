import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import cn from '../../utils/cn';

function getPaginationSlots(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i);
  }

  if (currentPage <= 3) {
    return [0, 1, 2, 3, 4, 'ellipsis-right', totalPages - 1];
  }

  if (currentPage >= totalPages - 4) {
    return [
      0,
      'ellipsis-left',
      totalPages - 5,
      totalPages - 4,
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
    ];
  }

  return [
    0,
    'ellipsis-left',
    currentPage - 1,
    currentPage,
    currentPage + 1,
    'ellipsis-right',
    totalPages - 1,
  ];
}

export default function Pagination({
  page = 0,
  totalPages = 0,
  onChange,
  className = '',
}) {
  if (!totalPages || totalPages <= 1) {
    return null;
  }

  const isFirst = page <= 0;
  const isLast = page >= totalPages - 1;
  const slots = getPaginationSlots(page, totalPages);

  return (
    <nav
      role="navigation"
      aria-label="Pagination Navigation"
      className={cn('flex items-center justify-center gap-1 select-none', className)}
    >
      <button
        type="button"
        disabled={isFirst}
        onClick={() => !isFirst && onChange?.(page - 1)}
        aria-label="Previous page"
        className={cn(
          'p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
          isFirst && 'opacity-40 cursor-not-allowed pointer-events-none'
        )}
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      {slots.map((slot, index) => {
        if (typeof slot === 'string') {
          return (
            <span
              key={`ellipsis-${index}`}
              aria-hidden="true"
              className="w-9 h-9 flex items-center justify-center text-slate-400 text-sm"
            >
              …
            </span>
          );
        }

        const isCurrent = slot === page;

        return (
          <button
            key={slot}
            type="button"
            onClick={() => onChange?.(slot)}
            aria-current={isCurrent ? 'page' : undefined}
            aria-label={`Page ${slot + 1}`}
            className={cn(
              'w-9 h-9 rounded-xl text-sm font-medium transition-colors flex items-center justify-center',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
              isCurrent
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
            )}
          >
            {slot + 1}
          </button>
        );
      })}

      <button
        type="button"
        disabled={isLast}
        onClick={() => !isLast && onChange?.(page + 1)}
        aria-label="Next page"
        className={cn(
          'p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
          isLast && 'opacity-40 cursor-not-allowed pointer-events-none'
        )}
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </nav>
  );
}
