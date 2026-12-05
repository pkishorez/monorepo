import { useEffect, useId, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { ChevronLeftIcon } from 'lucide-react';
import { cn } from '@kestack/web-platform/ui-deprecated/components/utils';
import type { Aside as Shown } from '../logic/shared/index.ts';

const TABS: ReadonlyArray<readonly [Shown, string]> = [
  ['world', 'World'],
  ['stories', 'Stories'],
];

const BAR =
  'flex h-10 shrink-0 items-stretch border-b border-border/50 px-1 text-[13px] font-medium touch:h-12 @3xl:px-2';

const TAB =
  'relative touch-manipulation px-2 outline-none transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset motion-reduce:transition-none';

export function Aside({
  showing,
  told,
  drawn,
  opener,
  world,
  stories,
  onShow,
  onDraw,
}: {
  readonly showing: Shown;
  readonly told: boolean;
  readonly drawn: boolean;
  readonly opener: RefObject<HTMLButtonElement | null>;
  readonly world: ReactNode;
  readonly stories: ReactNode;
  readonly onShow: (aside: Shown) => void;
  readonly onDraw: (open: boolean) => void;
}) {
  const id = useId();
  const back = useRef<HTMLButtonElement>(null);
  const was = useRef(drawn);
  useEffect(() => {
    if (was.current === drawn) return;
    was.current = drawn;
    (drawn ? back : opener).current?.focus({ preventScroll: true });
  }, [drawn, opener]);
  return (
    <aside
      aria-label={told ? 'World and Stories' : 'World'}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !drawn || event.defaultPrevented) return;
        event.preventDefault();
        onDraw(false);
      }}
      className={cn(
        'absolute inset-0 z-10 flex min-h-0 flex-col bg-background transition-[translate,visibility] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none',
        drawn ? 'visible translate-x-0' : 'invisible translate-x-full',
        '@3xl:visible @3xl:static @3xl:z-auto @3xl:w-80 @3xl:shrink-0 @3xl:translate-x-0 @3xl:border-l @3xl:border-border/50 @3xl:transition-none',
      )}
    >
      <div className={BAR}>
        <button
          ref={back}
          type="button"
          aria-label="Back to the Board"
          onClick={() => onDraw(false)}
          className={cn(
            TAB,
            'flex w-10 items-center justify-center text-muted-foreground hover:text-foreground touch:w-12 @3xl:hidden',
          )}
        >
          <ChevronLeftIcon aria-hidden className="size-4" />
        </button>
        {told ? (
          <div
            role="tablist"
            className="flex items-stretch"
            onKeyDown={(event) => {
              if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')
                return;
              event.preventDefault();
              const next: Shown = showing === 'world' ? 'stories' : 'world';
              onShow(next);
              document.getElementById(`${id}-${next}`)?.focus();
            }}
          >
            {TABS.map(([aside, label]) => (
              <button
                key={aside}
                type="button"
                role="tab"
                id={`${id}-${aside}`}
                aria-selected={showing === aside}
                aria-controls={`${id}-panel`}
                tabIndex={showing === aside ? 0 : -1}
                onClick={() => onShow(aside)}
                className={cn(
                  TAB,
                  'text-muted-foreground after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full hover:text-foreground aria-selected:text-foreground aria-selected:after:bg-foreground',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        ) : (
          <h2 className="flex items-center px-2 text-muted-foreground">
            World
          </h2>
        )}
      </div>
      <div
        id={`${id}-panel`}
        role={told ? 'tabpanel' : undefined}
        aria-labelledby={told ? `${id}-${showing}` : undefined}
        className="flex min-h-0 flex-1 flex-col"
      >
        {showing === 'stories' ? stories : world}
      </div>
    </aside>
  );
}
