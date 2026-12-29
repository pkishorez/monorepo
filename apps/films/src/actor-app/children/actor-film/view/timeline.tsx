import { memo } from 'react';
import { clockText, lanes } from '../shared/index.ts';

const HANDLE = [
  'absolute inset-y-0 left-24 w-[calc(100%-6rem)] cursor-ew-resize appearance-none bg-transparent',
  'rounded-sm outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring',
  '[&::-webkit-slider-runnable-track]:h-full',
  '[&::-webkit-slider-thumb]:h-full [&::-webkit-slider-thumb]:w-0.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-foreground',
  '[&::-moz-range-thumb]:h-full [&::-moz-range-thumb]:w-0.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-foreground',
].join(' ');

export function Timeline({
  film,
  t,
  seconds,
  onSeek,
}: {
  readonly film: string;
  readonly t: number;
  readonly seconds: number;
  readonly onSeek: (t: number) => void;
}) {
  return (
    <div data-zone-gesture="disabled" className="relative">
      <Lanes film={film} seconds={seconds} />
      <input
        type="range"
        aria-label="Second of the film"
        aria-valuetext={`${clockText(t)} of ${clockText(seconds)}`}
        min={0}
        max={seconds}
        step={0.05}
        value={t}
        onChange={(event) => onSeek(event.currentTarget.valueAsNumber)}
        className={HANDLE}
      />
    </div>
  );
}

const Lanes = memo(function Lanes({
  film,
  seconds,
}: {
  readonly film: string;
  readonly seconds: number;
}) {
  const share = (part: number) => `${(part / seconds) * 100}%`;
  return (
    <div aria-hidden className="space-y-1.5 py-1">
      {lanes(film).map(({ who, bars }) => (
        <div key={who} className="flex h-6 items-center">
          <span className="w-24 shrink-0 truncate pr-3 text-caption text-muted-foreground">
            {who}
          </span>
          <div className="relative h-full flex-1 rounded-sm bg-muted/50">
            {bars.map(({ label, start, end }) => (
              <span
                key={`${label} ${start}`}
                className="@container absolute inset-y-0 rounded-sm bg-foreground/10 text-caption leading-6 text-foreground/80"
                style={{ left: share(start), width: share(end - start) }}
              >
                <span className="hidden truncate px-1.5 @[3.25rem]:block">
                  {label}
                </span>
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
});
