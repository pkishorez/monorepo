import { LoaderCircleIcon } from 'lucide-react';
import { cn } from '@kestack/web-platform/ui-deprecated/components/utils';
import type { Last } from '../logic/shared/index.ts';
import { MarkIcon } from './mark.tsx';

const SCROLLS =
  'min-w-0 flex-1 overflow-x-auto overscroll-x-contain whitespace-nowrap [mask-image:linear-gradient(to_right,black_calc(100%-12px),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

const said = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

function Status({ last }: { readonly last: Last }) {
  if (last.playing)
    return (
      <span className="flex items-center gap-1.5 text-running">
        <LoaderCircleIcon
          aria-hidden
          className="size-3.5 animate-spin motion-reduce:animate-none"
        />
        Playing
      </span>
    );
  if (last.stories.length === 0)
    return <span className="text-destructive">Could not play</span>;
  return (
    <span className={last.ok ? 'text-added' : 'text-destructive'}>
      {last.ok ? 'Played' : 'Failed'}
    </span>
  );
}

export function SoFar({
  last,
  detailed,
  onDetailed,
}: {
  readonly last: Last;
  readonly detailed: boolean;
  readonly onDetailed: (on: boolean) => void;
}) {
  const steps = last.stories.reduce(
    (sum, story) => sum + story.steps.length,
    0,
  );
  return (
    <section
      aria-label="The story so far"
      className="max-h-[45%] shrink-0 overflow-y-auto overscroll-contain border-b border-border/50 bg-muted/30 px-3 pt-2 pb-2.5"
    >
      <header className="flex min-h-7 items-center gap-2 text-xs font-medium touch:min-h-11">
        <span role="status" className="flex items-center gap-2">
          <Status last={last} />
          {last.stories.length > 0 && (
            <span className="font-normal text-muted-foreground tabular-nums">
              {said(last.stories.length, 'story', 'stories')}
              {steps > 0 && `, ${said(steps, 'step', 'steps')}`}
            </span>
          )}
        </span>
        {steps > 0 && (
          <button
            type="button"
            aria-pressed={detailed}
            onClick={() => onDetailed(!detailed)}
            className="ml-auto flex h-7 touch-manipulation items-center rounded-md px-2 font-normal text-muted-foreground outline-none transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-muted aria-pressed:text-foreground motion-reduce:transition-none touch:h-11 touch:px-3"
          >
            Steps
          </button>
        )}
      </header>
      {last.stories.length > 0 && (
        <ol className="flex flex-col gap-0.5 pt-0.5">
          {last.stories.map((story, at) => (
            <li key={story.id} className="flex flex-col">
              <span className="flex min-h-6 min-w-0 items-center gap-2 text-[13px] leading-5">
                <span
                  className={cn(
                    SCROLLS,
                    story.mark === 'unplayed' && 'text-muted-foreground',
                  )}
                >
                  <span className="inline-block pr-3">
                    {at > 0 && (
                      <span className="text-muted-foreground">then </span>
                    )}
                    <span className={cn(at === 0 && 'font-medium')}>
                      {story.name}
                    </span>
                    {story.expect === 'failed' && (
                      <span className="pl-2 text-xs text-destructive">
                        expect failed
                      </span>
                    )}
                  </span>
                </span>
                {story.mark !== 'unplayed' && <MarkIcon mark={story.mark} />}
              </span>
              {detailed && story.steps.length > 0 && (
                <ol className="flex flex-col pb-1 pl-3 font-mono text-[11px] leading-5">
                  {story.steps.map((step, index) => (
                    <li key={index} className="flex min-w-0 items-center gap-2">
                      <MarkIcon
                        mark={step.mark}
                        className="size-3 opacity-100"
                      />
                      <span className={SCROLLS}>
                        <span
                          className={cn(
                            'inline-block pr-3',
                            step.mark === 'unplayed' && 'text-muted-foreground',
                          )}
                        >
                          {step.label}
                          {step.reason && (
                            <span className="text-destructive">
                              {' '}
                              {step.reason}
                            </span>
                          )}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </li>
          ))}
        </ol>
      )}
      {last.reason && (
        <p
          role="alert"
          className="mt-1.5 rounded-md bg-destructive/8 px-2.5 py-2 text-xs leading-5 text-pretty text-destructive [overflow-wrap:anywhere]"
        >
          {last.reason}
        </p>
      )}
    </section>
  );
}
