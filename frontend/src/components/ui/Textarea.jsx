import React, { forwardRef, useId } from 'react';
import cn from '../../utils/cn';

const Textarea = forwardRef(function Textarea(
  {
    label,
    id,
    error,
    hint,
    required = false,
    rows = 3,
    className = '',
    disabled = false,
    ...rest
  },
  ref
) {
  const generatedId = useId();
  const textareaId = id || generatedId;
  const hintId = `${textareaId}-hint`;
  const errorId = `${textareaId}-error`;

  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={textareaId}
          className="block text-sm font-medium text-slate-700 mb-1"
        >
          {label}
          {required && (
            <span className="text-red-500 ml-1" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}

      <div className="relative rounded-xl shadow-xs">
        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          disabled={disabled}
          required={required}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={describedBy}
          className={cn(
            'block w-full rounded-xl bg-white text-slate-900 text-sm transition-colors duration-150',
            'border py-2.5 px-3.5 placeholder:text-slate-400',
            'focus:outline-none focus:ring-2 focus:ring-offset-0',
            error
              ? 'border-red-300 text-red-900 focus:border-red-500 focus:ring-red-500'
              : 'border-slate-300 focus:border-indigo-600 focus:ring-indigo-600',
            disabled && 'bg-slate-50 text-slate-500 cursor-not-allowed border-slate-200',
            className
          )}
          {...rest}
        />
      </div>

      {error ? (
        <p id={errorId} className="mt-1.5 text-xs text-red-600 font-medium">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="mt-1.5 text-xs text-slate-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

export default Textarea;
