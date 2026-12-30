import { CheckIcon, MousePointerClickIcon, ZapIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { StepRow } from '../shape.ts';

const RAIL = 'relative flex w-8 shrink-0 justify-center';

const LINE =
  "before:absolute before:inset-y-0 before:w-px before:bg-border before:content-['']";

function Wait({ says, mark }: StepRow) {
  return (
    <>
      <span aria-hidden className={cn(RAIL, LINE)} />
      <span
        className={cn(
          'py-1.5 text-caption tabular-nums',
          mark === 'Now' ? 'text-foreground' : 'text-muted-foreground',
        )}
      >
        {says}
      </span>
    </>
  );
}

function Act({ kind, says, times, mark }: StepRow) {
  const Icon =
    mark === 'Done'
      ? CheckIcon
      : kind === 'Screen'
        ? MousePointerClickIcon
        : ZapIcon;
  return (
    <>
      <span aria-hidden className={cn(RAIL, 'items-start')}>
        <span
          className={cn(
            'grid size-6 place-items-center rounded-full',
            mark === 'Now'
              ? 'bg-foreground text-background'
              : 'bg-foreground/8 text-muted-foreground',
          )}
        >
          <Icon className="size-3.5" />
        </span>
      </span>
      <span
        className={cn(
          'min-w-0 flex-1 py-0.5 text-label wrap-anywhere',
          mark === 'Done' && 'text-muted-foreground',
        )}
      >
        {says}
        {times > 1 && (
          <span className="text-muted-foreground tabular-nums"> ×{times}</span>
        )}
      </span>
    </>
  );
}

export function Steps({
  name,
  about,
  steps,
  isPlaying,
}: {
  readonly name: string;
  readonly about: string | null;
  readonly steps: ReadonlyArray<StepRow>;
  readonly isPlaying: boolean;
}) {
  const now = useRef<HTMLLIElement>(null);
  const at = steps.findIndex(({ mark }) => mark === 'Now');
  useEffect(() => {
    if (isPlaying) now.current?.scrollIntoView?.({ block: 'nearest' });
  }, [isPlaying, at]);
  return (
    <div className="flex flex-col gap-3 border-t border-border px-3 py-3">
      {about !== null && (
        <p className="text-caption text-pretty text-muted-foreground">
          {about}
        </p>
      )}
      <ol aria-label={`Steps of ${name}`} className="flex flex-col gap-1">
        {steps.map((step, index) => (
          <li
            key={index}
            ref={index === at ? now : undefined}
            aria-current={step.mark === 'Now' ? 'step' : undefined}
            className="flex gap-3"
          >
            {step.kind === 'Wait' ? <Wait {...step} /> : <Act {...step} />}
          </li>
        ))}
      </ol>
    </div>
  );
}
