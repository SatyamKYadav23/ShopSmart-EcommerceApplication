import React from 'react';
import { Link } from 'react-router-dom';
import Card from '../ui/Card';
import cn from '../../utils/cn';

const STATUS_META = [
  {
    key: 'PLACED',
    label: 'Placed',
    bg: 'bg-indigo-600',
    dot: 'bg-indigo-600',
  },
  {
    key: 'SHIPPED',
    label: 'Shipped',
    bg: 'bg-amber-500',
    dot: 'bg-amber-500',
  },
  {
    key: 'DELIVERED',
    label: 'Delivered',
    bg: 'bg-emerald-500',
    dot: 'bg-emerald-500',
  },
  {
    key: 'CANCELLED',
    label: 'Cancelled',
    bg: 'bg-rose-500',
    dot: 'bg-rose-500',
  },
];

export default function OrderStatusBreakdown({ counts }) {
  const placed = Number(counts?.PLACED || 0);
  const shipped = Number(counts?.SHIPPED || 0);
  const delivered = Number(counts?.DELIVERED || 0);
  const cancelled = Number(counts?.CANCELLED || 0);
  const total = placed + shipped + delivered + cancelled;

  return (
    <Card className="p-6 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">
              Order Status
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Breakdown by fulfilment stage
            </p>
          </div>
          {total > 0 && (
            <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
              {total} total
            </span>
          )}
        </div>

        {total === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No orders yet
          </div>
        ) : (
          <div className="mt-4">
            {/* Horizontal Stacked Bar */}
            <div
              role="img"
              aria-label={`Order status breakdown: Placed ${placed}, Shipped ${shipped}, Delivered ${delivered}, Cancelled ${cancelled}`}
              className="h-3.5 w-full bg-slate-100 rounded-full flex overflow-hidden shadow-inner"
            >
              {STATUS_META.map((meta) => {
                const count = Number(counts?.[meta.key] || 0);
                if (count === 0) return null;
                const pct = (count / total) * 100;
                return (
                  <div
                    key={meta.key}
                    style={{ width: `${pct}%` }}
                    className={cn(meta.bg, 'h-full transition-all duration-300')}
                    title={`${meta.label}: ${count} (${Math.round(pct)}%)`}
                  />
                );
              })}
            </div>

            {/* Legend List */}
            <ul className="divide-y divide-slate-100 mt-5">
              {STATUS_META.map((meta) => {
                const count = Number(counts?.[meta.key] || 0);
                const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                return (
                  <li key={meta.key}>
                    <Link
                      to={`/admin/orders?status=${meta.key}`}
                      className="flex items-center justify-between py-2.5 px-2 rounded-xl hover:bg-slate-50 transition-colors group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={cn('w-2.5 h-2.5 rounded-full shrink-0', meta.dot)}
                          aria-hidden="true"
                        />
                        <span className="text-sm font-medium text-slate-700 group-hover:text-slate-900 transition-colors">
                          {meta.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-slate-900">
                          {count}
                        </span>
                        <span className="text-xs text-slate-500 w-10 text-right">
                          {pct}%
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </Card>
  );
}
