import React, { useState } from 'react';
import RatingStars from '../../ui/RatingStars';
import Textarea from '../../ui/Textarea';
import Button from '../../ui/Button';
import { getFieldErrors, getErrorMessage } from '../../../utils/errors';
import cn from '../../../utils/cn';

export default function ReviewForm({
  initialRating = 0,
  initialComment = '',
  onSubmit,
  onCancel,
  isEditing = false,
  isSubmitting = false,
  serverError = '',
  fieldErrors: propFieldErrors,
  className = '',
}) {
  const [rating, setRating] = useState(initialRating || 0);
  const [comment, setComment] = useState(initialComment || '');
  const [localErrors, setLocalErrors] = useState({});
  const [localLoading, setLocalLoading] = useState(false);
  const [generalError, setGeneralError] = useState(serverError);

  const [prevInitial, setPrevInitial] = useState({
    rating: initialRating,
    comment: initialComment,
    serverError,
  });

  if (
    prevInitial.rating !== initialRating ||
    prevInitial.comment !== initialComment ||
    prevInitial.serverError !== serverError
  ) {
    setPrevInitial({
      rating: initialRating,
      comment: initialComment,
      serverError,
    });
    setRating(initialRating || 0);
    setComment(initialComment || '');
    setGeneralError(serverError);
  }

  const ratingError = localErrors.rating || propFieldErrors?.rating;
  const commentError = localErrors.comment || propFieldErrors?.comment;
  const loading = isSubmitting || localLoading;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGeneralError('');
    const newErrors = {};

    if (!rating || rating === 0) {
      newErrors.rating = 'Please select a rating';
    } else if (rating < 1 || rating > 5) {
      newErrors.rating = 'Rating must be between 1 and 5';
    }

    if (comment && comment.length > 1000) {
      newErrors.comment = 'Comment must not exceed 1000 characters';
    }

    if (Object.keys(newErrors).length > 0) {
      setLocalErrors(newErrors);
      return;
    }

    setLocalErrors({});

    if (onSubmit) {
      try {
        setLocalLoading(true);
        await onSubmit({ rating, comment: comment.trim() });
      } catch (err) {
        const apiFieldErrors = getFieldErrors(err);
        if (apiFieldErrors && Object.keys(apiFieldErrors).length > 0) {
          setLocalErrors(apiFieldErrors);
        } else {
          setGeneralError(getErrorMessage(err));
        }
      } finally {
        setLocalLoading(false);
      }
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        'p-6 bg-slate-50/70 border border-slate-200/80 rounded-2xl space-y-4',
        className
      )}
      noValidate
    >
      <div>
        <h3 className="text-base font-semibold text-slate-900 mb-1">
          {isEditing ? 'Edit your review' : 'Write a review'}
        </h3>
        <p className="text-xs text-slate-500">
          Share your experience with this product to help others make better choices.
        </p>
      </div>

      {generalError && (
        <div
          role="alert"
          className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700"
        >
          {generalError}
        </div>
      )}

      {/* Interactive star rating picker */}
      <div>
        <span className="block text-sm font-medium text-slate-700 mb-1.5">
          Rating <span className="text-red-500">*</span>
        </span>
        <RatingStars
          interactive
          size="lg"
          value={rating}
          onChange={(newVal) => {
            setRating(newVal);
            setLocalErrors((prev) => ({ ...prev, rating: '' }));
          }}
        />
        {ratingError && (
          <p className="mt-1 text-xs text-red-600" role="alert">
            {ratingError}
          </p>
        )}
      </div>

      {/* Review comment with live character counter */}
      <div>
        <Textarea
          id="review-comment"
          label="Your review"
          rows={4}
          value={comment}
          maxLength={1000}
          error={commentError}
          placeholder="What did you like or dislike? How did you use it?"
          onChange={(e) => {
            setComment(e.target.value);
            setLocalErrors((prev) => ({ ...prev, comment: '' }));
          }}
        />
        <div className="flex justify-end mt-1 text-xs text-slate-500">
          <span aria-live="polite">
            {comment.length} / 1000
          </span>
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex items-center gap-3 pt-1">
        <Button
          type="submit"
          loading={loading}
          disabled={!rating || rating === 0 || loading}
        >
          {isEditing ? 'Update review' : 'Submit review'}
        </Button>

        {(isEditing || onCancel) && (
          <Button
            type="button"
            variant="secondary"
            onClick={onCancel}
            disabled={loading}
          >
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
