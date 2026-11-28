import React from 'react';
import { formatPercent } from '../services/calculationService';

interface BudgetProgressBarProps {
  percent: number;
  rendahMaxPercent?: number;
  showLabel?: boolean;
}

export const BudgetProgressBar: React.FC<BudgetProgressBarProps> = ({
  percent,
  rendahMaxPercent = 50,
  showLabel = true,
}) => {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));

  let barColor = 'bg-emerald-600';
  if (percent <= 0.0001) {
    barColor = 'bg-red-500';
  } else if (percent < rendahMaxPercent) {
    barColor = 'bg-amber-500';
  }

  return (
    <div className="flex items-center gap-2.5 min-w-[110px]">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-200 ${barColor}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {showLabel && (
        <span className="w-16 text-right text-xs font-semibold text-slate-700 tabular-nums shrink-0">
          {formatPercent(percent)}
        </span>
      )}
    </div>
  );
};
