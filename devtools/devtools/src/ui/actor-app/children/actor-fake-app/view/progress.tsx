import type { progressOf } from '../logic/shared/index.js';

export const CALM_CLASS =
  'transition-[color,background-color,scale,opacity] duration-200 data-disabled:delay-500';

type Progress = ReturnType<typeof progressOf>;

export const saidOf = ({ taken, missed, of }: Progress) =>
  `${taken} of ${of} taken${missed > 0 ? ` · ${missed} failed` : ''}`;

export function ProgressBar({ taken, missed, of }: Progress) {
  const done = taken + missed;
  return (
    <div
      role="progressbar"
      aria-label="Screenshots taken"
      aria-valuemin={0}
      aria-valuemax={of}
      aria-valuenow={done}
      className="h-1 overflow-hidden rounded-full bg-muted"
    >
      <div
        className={`h-full origin-left rounded-full bg-primary motion-reduce:transition-none ${done === 0 ? '' : 'transition-transform duration-500 ease-linear'}`}
        style={{ transform: `scaleX(${done / of})` }}
      />
    </div>
  );
}
