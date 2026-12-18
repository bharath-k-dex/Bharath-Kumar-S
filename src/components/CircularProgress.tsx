import React from 'react';
import type {AttendanceStatusLevel} from '../types';

interface Props {
  percentage: number;
  statusLevel: AttendanceStatusLevel;
  statusLabel: string;
  size?: number;
  strokeWidth?: number;
  subtitle?: string;
}

export function CircularProgress({
  percentage,
  statusLevel,
  statusLabel,
  size = 196,
  strokeWidth = 14,
  subtitle = 'Overall Attendance',
}: Props) {
  const clamped = Math.max(0, Math.min(100, percentage));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const statusColor =
    statusLevel === 'green'
      ? 'text-emerald-600 dark:text-emerald-400'
      : statusLevel === 'yellow'
      ? 'text-amber-600 dark:text-amber-400'
      : statusLevel === 'red'
      ? 'text-red-600 dark:text-red-400'
      : 'text-slate-500 dark:text-slate-400';

  const gradId = React.useId();

  return (
    <div className="relative inline-flex items-center justify-center" style={{width: size, height: size}}>
      <svg width={size} height={size} className="-rotate-90" aria-label={`${percentage.toFixed(1)}% attendance`}>
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            {statusLevel === 'red' ? (
              <>
                <stop offset="0%" stopColor="#ef4444" />
                <stop offset="100%" stopColor="#a855f7" />
              </>
            ) : statusLevel === 'yellow' ? (
              <>
                <stop offset="0%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#6366f1" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#2563eb" />
                <stop offset="50%" stopColor="#6366f1" />
                <stop offset="100%" stopColor="#9333ea" />
              </>
            )}
          </linearGradient>
        </defs>

        {/* Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-slate-100 dark:text-slate-800"
        />

        {/* Progress Arc */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{transition: 'stroke-dashoffset 500ms cubic-bezier(0.16, 1, 0.3, 1)'}}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{subtitle}</span>
        <span className="text-3xl font-bold font-mono tabular-nums tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
          {clamped.toFixed(1)}%
        </span>
        <span className={`text-xs font-semibold mt-1 ${statusColor}`}>{statusLabel}</span>
      </div>
    </div>
  );
}
