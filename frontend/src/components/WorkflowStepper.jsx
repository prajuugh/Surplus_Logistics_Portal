import React from 'react';
import { Check } from 'lucide-react';

const STEPS = ['Available', 'Claimed', 'Assigned', 'Picked Up', 'Delivered'];

export default function WorkflowStepper({ status }) {
  if (status === 'Cancelled' || status === 'Expired') {
    return (
      <div className="text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/70 rounded-xl px-3 py-2">
        Workflow closed: Listing marked as {status}.
      </div>
    );
  }

  const currentIdx = Math.max(0, STEPS.indexOf(status));

  return (
    <div className="flex items-center justify-between gap-1 w-full pt-1">
      {STEPS.map((step, idx) => {
        const done = idx <= currentIdx;
        const active = idx === currentIdx;
        return (
          <React.Fragment key={step}>
            <div className="flex flex-col items-center min-w-0">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold border transition-all ${
                  done
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm shadow-emerald-600/30'
                    : 'bg-white dark:bg-[#0e1e18] border-stone-300 dark:border-emerald-900 text-stone-400 dark:text-slate-500'
                } ${active ? 'ring-4 ring-emerald-500/20' : ''}`}
              >
                {done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
              </div>
              <span
                className={`mt-1.5 text-[10px] font-semibold text-center truncate max-w-[68px] ${
                  done
                    ? 'text-emerald-800 dark:text-emerald-300'
                    : 'text-stone-400 dark:text-slate-500'
                }`}
              >
                {step}
              </span>
            </div>
            {idx < STEPS.length - 1 && (
              <div
                className={`flex-1 h-0.5 -mt-5 rounded-full transition-colors ${
                  idx < currentIdx
                    ? 'bg-emerald-600 dark:bg-emerald-500'
                    : 'bg-stone-200 dark:bg-emerald-950'
                }`}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}
