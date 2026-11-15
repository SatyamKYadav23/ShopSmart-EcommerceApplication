import React from 'react';
import RatingStars from '../../ui/RatingStars';
import Button from '../../ui/Button';
import ErrorState from '../../ui/ErrorState';
import { formatDate, initials } from '../../../utils/format';
import cn from '../../../utils/cn';

export default function ReviewList({
  reviews = [],
  loading = false,
  hasMore = false,
  onLoadMore,
  loadingMore = false,
  error = null,
  onRetry,
  className = '',
}) {
  if (loading && (!reviews || reviews.length === 0)) {
    return (
      <div
        className={cn('space-y-4', className)}
        aria-busy="true"
        aria-label="Loading reviews"
      >
        {[1, 2, 3].map((n) => (
          <div
            key={n}
            className="p-5 bg-white border border-slate-100 rounded-2xl animate-pulse space-y-3 shadow-2xs"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-slate-200 shrink-0" />
                <div className="space-y-1.5">
                  <div className="h-4 w-28 bg-slate-200 rounded" />
                  <div className="h-3 w-16 bg-slate-200 rounded" />
                </div>
              </div>
              <div className="h-4 w-20 bg-slate-200 rounded" />
            </div>
            <div className="h-10 w-full bg-slate-200 rounded pl-12" />
          </div>
        ))}
      </div>
    );
  }

  if (error && (!reviews || reviews.length === 0)) {
    return (
      <ErrorState
        message={typeof error === 'string' ? error : 'Failed to load reviews.'}
        onRetry={onRetry}
        className={className}
      />
    );
  }

  if (!loading && (!reviews || reviews.length === 0)) {
    return (
      <div
        className={cn(
          'text-center py-8 px-4 bg-slate-50/60 rounded-2xl border border-dashed border-slate-200',
          className
        )}
      >
        <p className="text-slate-600 text-sm">
          No written reviews yet. Be the first to share your thoughts.
        </p>
      </div>
    );
  }

  return (
    <div className={cn('space-y-4', className)}>
      <div className="space-y-3">
        {reviews.map((review) => (
          <div
            key={review.id}
            className="p-5 bg-white border border-slate-100 rounded-2xl shadow-2xs space-y-2.5 transition-colors"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0 select-none"
                  aria-hidden="true"
                >
                  {initials(review.userName)}
                </div>
                <div className="min-w-0">
                  <span className="block font-semibold text-sm text-slate-900 leading-tight truncate">
                    {review.userName}
                  </span>
                  <span className="block text-xs text-slate-400">
                    {formatDate(review.createdAt)}
                  </span>
                </div>
              </div>
              <RatingStars value={review.rating} size="sm" className="shrink-0" />
            </div>

            {review.comment && (
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line pl-12">
                {review.comment}
              </p>
            )}
          </div>
        ))}
      </div>

      {hasMore && (
        <div className="pt-2 flex justify-center">
          <Button
            variant="secondary"
            onClick={onLoadMore}
            loading={loadingMore}
          >
            Show more reviews
          </Button>
        </div>
      )}
    </div>
  );
}
