import React from 'react';
import { Clock } from 'lucide-react';
import { formatDateTime, getTimeRemaining } from '../lib/api';

export default function UrgencyBar({ preparedAt, deadline }) {
  const rem = getTimeRemaining(deadline);
  const start = preparedAt ? new Date(preparedAt).getTime() : Date.now() - 3600 * 1000;
  const end = new Date(deadline).getTime();
  const total = Math.max(end - start, 1);
  const remainingMs = Math.max(end - Date.now(), 0);
  const pct = rem.expired ? 0 : Math.min(100, Math.max(6, Math.round((remainingMs / total) * 100)));

  const barColor = rem.expired
    ? 'bg-rose-500'
    : rem.urgent
    ? 'bg-amber-500'
    : 'bg-emerald-500';

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 text-stone-600 dark:text-slate-400">
          <Clock className={`w-3.5 h-3.5 ${rem.urgent ? 'text-amber-500' : 'text-emerald-600 dark:text-emerald-400'}`} />
          Best before {formatDateTime(deadline)}
        </span>
        <span
          className={`font-bold tabular-nums ${
            rem.expired
              ? 'text-rose-600 dark:text-rose-400'
              : rem.urgent
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-emerald-700 dark:text-emerald-400'
          }`}
        >
          {rem.label}
        </span>
      </div>
      <div className="w-full h-1.5 rounded-full bg-stone-200/80 dark:bg-emerald-950 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
