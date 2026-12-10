import { ScissorsIcon, XIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import type { Shown } from '../logic/shared/index.ts';
import { CHOICES, savedOf, trimDoneOf, trimLineOf } from './format.ts';

type Choice = (typeof CHOICES)[number]['value'];

function Working({
  video,
  onCancel,
}: {
  readonly video: Shown;
  readonly onCancel: () => void;
}) {
  const edit = video.edit!;
  const done = trimDoneOf(edit);
  const label = CHOICES.find(({ value }) => value === edit.choice)?.label;
  return (
    <div className="flex items-center gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="flex justify-between gap-2 text-caption">
          <span className="truncate font-medium">Trimming · {label}</span>
          <span
            aria-live="polite"
            className="truncate text-muted-foreground tabular-nums"
          >
            {trimLineOf(edit)}
          </span>
        </p>
        <span
          role="progressbar"
          aria-label="Trim"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(done * 100)}
          className="block h-1 overflow-hidden rounded-full bg-muted"
        >
          <span
            className={`block h-full rounded-full bg-primary transition-[width] duration-300 ease-out ${edit.state === 'queued' ? 'animate-pulse' : ''}`}
            style={{ width: `${Math.max(done, 0.02) * 100}%` }}
          />
        </span>
      </div>
      <Button
        variant="secondary"
        size="sm"
        disabled={!video.writable}
        onClick={onCancel}
      >
        <XIcon aria-hidden />
        Cancel
      </Button>
    </div>
  );
}

function Outcome({ video }: { readonly video: Shown }) {
  const edit = video.edit;
  if (edit === null || edit === undefined) return null;
  if (edit.state === 'failed')
    return (
      <p className="text-caption text-pretty text-(--failed-foreground,var(--destructive))">
        {edit.error ?? 'The trim failed.'}
      </p>
    );
  if (edit.state !== 'ready') return null;
  const label = CHOICES.find(({ value }) => value === edit.choice)?.label;
  return (
    <div className="flex flex-col gap-1">
      <p className="text-caption text-muted-foreground tabular-nums">
        Trimmed at {label}
        {video.saved === null ? '' : ` · ${savedOf(video.saved)} shorter`}
        {edit.cuts === null ? '' : ` · ${edit.cuts} cuts`}
      </p>
      {edit.missing !== null && (
        <p className="text-caption text-pretty text-muted-foreground">
          {edit.missing}
        </p>
      )}
    </div>
  );
}

export function Trim({
  video,
  choice,
  onChoice,
  onTrim,
  onCancel,
}: {
  readonly video: Shown;
  readonly choice: Choice;
  readonly onChoice: (choice: Choice) => void;
  readonly onTrim: () => void;
  readonly onCancel: () => void;
}) {
  if (video.trimming)
    return (
      <section aria-label="Trim" className="flex flex-col gap-2">
        <Working video={video} onCancel={onCancel} />
      </section>
    );
  const about = CHOICES.find(({ value }) => value === choice)?.about ?? '';
  return (
    <section aria-label="Trim" className="flex flex-col gap-2.5">
      <Outcome video={video} />
      <div className="flex items-center gap-2">
        <SegmentedControl<Choice>
          aria-label="How much to trim"
          size="sm"
          value={choice}
          onValueChange={(next) => next !== null && onChoice(next)}
          disabled={!video.writable}
          className="min-w-0 flex-1"
        >
          {CHOICES.map(({ value, label }) => (
            <SegmentedControlItem key={value} value={value}>
              {label}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
        <Button size="sm" disabled={!video.writable} onClick={onTrim}>
          <ScissorsIcon aria-hidden />
          {video.edit === null || video.edit === undefined
            ? 'Trim'
            : 'Trim again'}
        </Button>
      </div>
      <p className="text-caption text-pretty text-muted-foreground">{about}</p>
    </section>
  );
}
