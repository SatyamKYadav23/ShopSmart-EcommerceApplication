import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import cn from '../../utils/cn';

export default function QuantityStepper({
  value = 1,
  min = 1,
  max,
  onChange,
  disabled = false,
  className = '',
}) {
  const isMin = value <= min || disabled;
  const isMax = (max !== undefined && value >= max) || disabled;

  const [localText, setLocalText] = useState(String(value));
  const [prevValue, setPrevValue] = useState(value);

  if (value !== prevValue) {
    setPrevValue(value);
    setLocalText(String(value));
  }

  const handleDecrease = () => {
    if (isMin || !onChange) return;
    const next = Math.max(min, value - 1);
    onChange(next);
  };

  const handleIncrease = () => {
    if (isMax || !onChange) return;
    const next = max !== undefined ? Math.min(max, value + 1) : value + 1;
    onChange(next);
  };

  const handleInputChange = (e) => {
    setLocalText(e.target.value);
  };

  const handleBlur = () => {
    const parsed = parseInt(localText, 10);
    if (isNaN(parsed) || parsed < min) {
      setLocalText(String(min));
      onChange?.(min);
    } else if (max !== undefined && parsed > max) {
      setLocalText(String(max));
      onChange?.(max);
    } else {
      setLocalText(String(parsed));
      onChange?.(parsed);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.target.blur();
    }
  };

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-2xs select-none',
        disabled && 'opacity-60 cursor-not-allowed bg-slate-50',
        className
      )}
    >
      <button
        type="button"
        disabled={isMin}
        onClick={handleDecrease}
        aria-label="Decrease quantity"
        className={cn(
          'w-7 h-7 flex items-center justify-center rounded-lg text-slate-600 transition-colors',
          'hover:bg-slate-100 hover:text-slate-900',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
          isMin && 'opacity-30 cursor-not-allowed pointer-events-none'
        )}
      >
        <Minus className="w-3.5 h-3.5" />
      </button>

      <input
        type="text"
        inputMode="numeric"
        aria-label="Quantity"
        disabled={disabled}
        value={localText}
        onChange={handleInputChange}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        className="w-10 text-center text-sm font-semibold text-slate-900 tabular-nums border-0 p-0 focus:outline-none focus:ring-0 bg-transparent"
      />

      <button
        type="button"
        disabled={isMax}
        onClick={handleIncrease}
        aria-label="Increase quantity"
        className={cn(
          'w-7 h-7 flex items-center justify-center rounded-lg text-slate-600 transition-colors',
          'hover:bg-slate-100 hover:text-slate-900',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
          isMax && 'opacity-30 cursor-not-allowed pointer-events-none'
        )}
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
