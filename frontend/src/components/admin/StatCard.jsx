import React from 'react';
import Card from '../ui/Card';
import Skeleton from '../ui/Skeleton';
import cn from '../../utils/cn';

const toneClasses = {
  primary: 'bg-indigo-50 text-indigo-600 border-indigo-100',
  success: 'bg-emerald-50 text-emerald-600 border-emerald-100',
  warning: 'bg-amber-50 text-amber-600 border-amber-100',
  danger: 'bg-rose-50 text-rose-600 border-rose-100',
  neutral: 'bg-slate-50 text-slate-600 border-slate-100',
};

export default function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'primary',
  loading = false,
}) {
  if (loading) {
    return (
      <Card className="p-6">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-10 rounded-xl" />
        </div>
        <div className="mt-4">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-3 w-40 mt-2" />
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm font-medium text-slate-500">{label}</span>
        {Icon && (
          <div
            className={cn(
              'p-2.5 rounded-xl border flex items-center justify-center shrink-0',
              toneClasses[tone] || toneClasses.primary
            )}
            aria-hidden="true"
          >
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
      <div className="mt-3">
        <div className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          {value}
        </div>
        {hint && (
          <p className="text-xs text-slate-500 mt-1">
            {hint}
          </p>
        )}
      </div>
    </Card>
  );
}
