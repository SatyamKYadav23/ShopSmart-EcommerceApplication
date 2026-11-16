import React from 'react';
import { Check, XCircle } from 'lucide-react';
import cn from '../../utils/cn';

const STEPS = [
  { key: 'PLACED', label: 'Placed' },
  { key: 'SHIPPED', label: 'Shipped' },
  { key: 'DELIVERED', label: 'Delivered' },
];

export default function OrderTimeline({ status, className = '' }) {
  const normStatus = status?.toUpperCase();

  if (normStatus === 'CANCELLED') {
    return (
      <div className={cn('w-full', className)}>
        <ol
          className="flex items-center justify-center p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700"
          aria-label="Order status timeline"
        >
          <li
            className="flex items-center gap-2 font-bold text-sm"
            aria-current="step"
          >
            <XCircle className="w-5 h-5 text-red-600 shrink-0" aria-hidden="true" />
            <span>Cancelled</span>
          </li>
        </ol>
      </div>
    );
  }

  const stepKeys = STEPS.map((s) => s.key);
  const activeIndex = Math.max(0, stepKeys.indexOf(normStatus));

  return (
    <div className={cn('w-full', className)}>
      <ol
        className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 sm:gap-2 w-full p-4 sm:p-6 bg-white rounded-2xl border border-slate-100 shadow-2xs"
        aria-label="Order status timeline"
      >
        {STEPS.map((step, idx) => {
          const isCompleted = idx < activeIndex;
          const isCurrent = idx === activeIndex;
          const isUpcoming = idx > activeIndex;

          return (
            <React.Fragment key={step.key}>
              <li
                aria-current={isCurrent ? 'step' : undefined}
                className="flex items-center gap-3 sm:flex-col sm:text-center sm:gap-2 flex-1"
              >
                {/* Step indicator circle */}
                <div
                  className={cn(
                    'w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors duration-150 shrink-0',
                    isCompleted && 'bg-emerald-600 text-white',
                    isCurrent &&
                      'bg-indigo-600 text-white ring-4 ring-indigo-100 shadow-xs',
                    isUpcoming && 'bg-slate-100 text-slate-400 border border-slate-200'
                  )}
                >
                  {isCompleted ? (
                    <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" />
                  ) : (
                    <span>{idx + 1}</span>
                  )}
                </div>

                {/* Step text */}
                <div className="min-w-0">
                  <p
                    className={cn(
                      'text-sm transition-colors duration-150',
                      isCompleted && 'font-semibold text-slate-900',
                      isCurrent && 'font-bold text-indigo-600',
                      isUpcoming && 'font-medium text-slate-400'
                    )}
                  >
                    {step.label}
                  </p>
                </div>
              </li>

              {/* Connecting line on desktop */}
              {idx < STEPS.length - 1 && (
                <div
                  className={cn(
                    'hidden sm:block flex-1 h-0.5 mx-2 -mt-6 transition-colors duration-150',
                    idx < activeIndex ? 'bg-emerald-600' : 'bg-slate-200'
                  )}
                  aria-hidden="true"
                />
              )}
            </React.Fragment>
          );
        })}
      </ol>
    </div>
  );
}
