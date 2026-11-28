import React from 'react';

interface KpiCardProps {
  title: string;
  value: string;
  subtext?: string;
  accentTone?: 'blue' | 'green' | 'orange' | 'navy';
  icon: React.ReactNode;
  progressPercent?: number;
}

const GRADIENT_CLASSES: Record<NonNullable<KpiCardProps['accentTone']>, string> = {
  blue: 'bg-gradient-to-br from-[#1B78F2] via-[#1564D4] to-[#0D46A8]',
  green: 'bg-gradient-to-br from-[#16AE6B] via-[#118F57] to-[#0A6E42]',
  orange: 'bg-gradient-to-br from-[#F7AD19] via-[#EB910C] to-[#D47104]',
  navy: 'bg-gradient-to-br from-[#113573] via-[#0B2759] to-[#06183D]',
};

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  subtext,
  accentTone = 'blue',
  icon,
  progressPercent,
}) => {
  const clampedProgress =
    progressPercent !== undefined
      ? Math.max(0, Math.min(100, Number.isFinite(progressPercent) ? progressPercent : 0))
      : null;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl px-4 py-4 sm:px-4.5 sm:py-5 text-white shadow-md transition-transform duration-150 hover:-translate-y-0.5 ${GRADIENT_CLASSES[accentTone]}`}
    >
      {/* Subtle decorative bar chart motif in background */}
      <svg
        viewBox="0 0 120 60"
        className="pointer-events-none absolute -right-2 -bottom-2 h-20 w-36 text-white/10"
        aria-hidden="true"
      >
        <rect x="10" y="34" width="14" height="26" rx="3" fill="currentColor" />
        <rect x="32" y="22" width="14" height="38" rx="3" fill="currentColor" />
        <rect x="54" y="28" width="14" height="32" rx="3" fill="currentColor" />
        <rect x="76" y="10" width="14" height="50" rx="3" fill="currentColor" />
        <rect x="98" y="18" width="14" height="42" rx="3" fill="currentColor" />
      </svg>

      <div className="relative z-10 flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/18 text-white backdrop-blur-xs">
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-white/90 truncate">{title}</p>
          <p className="mt-1 text-[18px] sm:text-[19px] xl:text-[17px] 2xl:text-[21px] font-extrabold tracking-tight text-white tabular-nums whitespace-nowrap leading-tight">
            {value}
          </p>
        </div>
      </div>

      {clampedProgress !== null ? (
        <div className="relative z-10 mt-3.5">
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/20">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all duration-300"
              style={{ width: `${clampedProgress}%` }}
            />
          </div>
          {subtext && (
            <p className="mt-1.5 text-[11px] font-medium text-white/85 truncate">{subtext}</p>
          )}
        </div>
      ) : (
        subtext && (
          <p className="relative z-10 mt-3 text-[11px] font-medium text-white/85 truncate">
            {subtext}
          </p>
        )
      )}
    </div>
  );
};
