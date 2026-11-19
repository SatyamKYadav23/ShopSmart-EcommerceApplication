import React, { useState } from 'react';
import Card from '../ui/Card';
import { formatCurrency } from '../../utils/format';
import cn from '../../utils/cn';

function formatBarDate(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length < 3) return dateStr;
  const [year, month, day] = parts;
  const d = new Date(Date.UTC(year, month - 1, day));
  const weekday = d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
  return `${weekday} ${day}`;
}

function formatAccessibleDate(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length < 3) return dateStr;
  const [year, month, day] = parts;
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export default function SalesChart({
  data = [],
  metric = 'revenue',
  onMetricChange,
}) {
  const [internalMetric, setInternalMetric] = useState(metric);
  const activeMetric = onMetricChange ? metric : internalMetric;

  const handleMetricToggle = (newMetric) => {
    if (onMetricChange) {
      onMetricChange(newMetric);
    } else {
      setInternalMetric(newMetric);
    }
  };

  const isRevenue = activeMetric === 'revenue';
  const values = data.map((d) => (isRevenue ? Number(d.revenue || 0) : Number(d.orderCount || 0)));
  const maxVal = Math.max(...values, 0);
  const totalVal = values.reduce((sum, v) => sum + v, 0);

  const summaryText = `Sales chart for the last 7 days showing ${
    isRevenue ? 'revenue' : 'orders'
  }. Total: ${isRevenue ? formatCurrency(totalVal) : `${totalVal} orders`}.`;

  return (
    <Card className="p-6 flex flex-col justify-between">
      {/* Header with Title and Segmented Control */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Sales & Orders
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Daily activity over the last 7 days
          </p>
        </div>

        {/* Segmented Control */}
        <div
          role="group"
          aria-label="Chart metric toggle"
          className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200/80 self-start sm:self-auto"
        >
          <button
            type="button"
            onClick={() => handleMetricToggle('revenue')}
            aria-pressed={isRevenue}
            className={cn(
              'px-3 py-1.5 text-xs font-semibold rounded-lg transition-all',
              isRevenue
                ? 'bg-white text-indigo-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            Revenue
          </button>
          <button
            type="button"
            onClick={() => handleMetricToggle('orders')}
            aria-pressed={!isRevenue}
            className={cn(
              'px-3 py-1.5 text-xs font-semibold rounded-lg transition-all',
              !isRevenue
                ? 'bg-white text-indigo-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            Orders
          </button>
        </div>
      </div>

      {/* Visual Chart Area */}
      <div
        role="img"
        aria-label={summaryText}
        className="relative pt-6 pb-2"
      >
        <div className="h-48 flex items-end justify-between gap-2 sm:gap-4 border-b border-slate-200 px-2">
          {data.map((day) => {
            const rawVal = isRevenue ? Number(day.revenue || 0) : Number(day.orderCount || 0);
            const formattedVal = isRevenue
              ? formatCurrency(rawVal)
              : `${rawVal} ${rawVal === 1 ? 'order' : 'orders'}`;
            const label = formatBarDate(day.date);
            const heightPct = rawVal === 0 ? 0 : maxVal > 0 ? Math.max(Math.round((rawVal / maxVal) * 100), 8) : 0;

            return (
              <div
                key={day.date}
                className="flex-1 flex flex-col items-center justify-end h-full group relative"
              >
                {/* Floating Tooltip on Hover / Focus */}
                <div
                  className="pointer-events-none absolute -top-8 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity z-10 whitespace-nowrap bg-slate-900 text-white text-[11px] font-medium px-2 py-1 rounded-md shadow-md"
                  aria-hidden="true"
                >
                  {formattedVal}
                </div>

                {/* Vertical Bar */}
                <div
                  tabIndex={0}
                  role="graphics-symbol"
                  title={`${label}: ${formattedVal}`}
                  aria-label={`${label}: ${formattedVal}`}
                  style={{ height: `${heightPct}%` }}
                  className={cn(
                    'w-full max-w-[36px] rounded-t-lg transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                    rawVal === 0
                      ? 'bg-transparent'
                      : 'bg-indigo-600 group-hover:bg-indigo-700 group-focus-within:bg-indigo-700'
                  )}
                />
              </div>
            );
          })}
        </div>

        {/* Labels under each bar */}
        <div className="flex justify-between gap-2 sm:gap-4 px-2 mt-3">
          {data.map((day) => (
            <div
              key={day.date}
              className="flex-1 text-center text-xs font-medium text-slate-500 truncate"
            >
              {formatBarDate(day.date)}
            </div>
          ))}
        </div>
      </div>

      {/* Visually Hidden Accessible Table for Screen Readers */}
      <table className="sr-only">
        <caption>Sales and orders for the last 7 days</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Orders</th>
            <th scope="col">Revenue</th>
          </tr>
        </thead>
        <tbody>
          {data.map((day) => (
            <tr key={day.date}>
              <td>{formatAccessibleDate(day.date)}</td>
              <td>{day.orderCount}</td>
              <td>{formatCurrency(day.revenue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
