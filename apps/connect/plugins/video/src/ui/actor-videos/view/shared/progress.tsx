import { useState } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';

export type ProgressProps = {
  readonly value: number | null;
  readonly label: string;
  readonly size?: 'default' | 'small';
  readonly tone?: 'default' | 'muted';
  readonly className?: string;
};

export function Progress({
  value,
  label,
  size = 'default',
  tone = 'default',
  className,
}: ProgressProps) {
  const percent =
    value === null ? null : Math.round(Math.min(Math.max(value, 0), 1) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent ?? undefined}
      aria-valuetext={percent === null ? label : `${label}, ${percent}%`}
      className={cn(
        'w-full overflow-hidden rounded-full bg-muted',
        size === 'small' ? 'h-0.5' : 'h-1',
        className,
      )}
    >
      <div
        className={cn(
          'h-full w-full origin-left rounded-full transition-transform duration-200 ease-out motion-reduce:transition-none',
          tone === 'muted' ? 'bg-muted-foreground' : 'bg-foreground',
        )}
        style={{ transform: `scaleX(${(percent ?? 0) / 100})` }}
      />
    </div>
  );
}

export function useRising(key: string, value: number): number {
  const [kept, setKept] = useState({ key, value });
  const next = kept.key !== key || value > kept.value ? { key, value } : kept;
  if (next !== kept) setKept(next);
  return next.value;
}
