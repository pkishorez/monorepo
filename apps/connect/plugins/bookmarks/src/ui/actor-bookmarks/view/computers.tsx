import { CheckIcon, XIcon } from 'lucide-react';
import {
  SidebarClose,
  SidebarHeader,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { Listed } from '../logic/shared/index.ts';

const ROW =
  'flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-control outline-none touch-manipulation select-none [-webkit-tap-highlight-color:transparent] transition-colors duration-150 ease-out active:bg-foreground/5 pointer-coarse:active:delay-75 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:bg-foreground/[0.07] hover:bg-foreground/5 pointer-fine:min-h-10';

function Computer({
  place,
  current,
  onPick,
}: {
  readonly place: Listed;
  readonly current: boolean;
  readonly onPick: () => void;
}) {
  return (
    <li>
      <SidebarClose
        data-sidebar-link=""
        aria-current={current ? 'page' : undefined}
        onClick={onPick}
        className={ROW}
      >
        <StatusDot
          tone={place.reachable ? 'ready' : 'idle'}
          stale={!place.reachable}
        />
        <span
          className={`min-w-0 flex-1 truncate ${place.reachable ? '' : 'text-muted-foreground'}`}
        >
          {place.computer}
        </span>
        {!place.reachable && (
          <span className="text-caption text-muted-foreground">Away</span>
        )}
        {place.unread > 0 && (
          <span className="text-caption text-muted-foreground tabular-nums">
            <span className="sr-only">, </span>
            {place.unread}
            <span className="sr-only"> unread</span>
          </span>
        )}
        <CheckIcon
          aria-hidden
          strokeWidth={2.5}
          className={`size-4 shrink-0 ${current ? 'text-foreground' : 'invisible'}`}
        />
      </SidebarClose>
    </li>
  );
}

export function Computers({
  places,
  picked,
  onPick,
}: {
  readonly places: ReadonlyArray<Listed>;
  readonly picked: string | null;
  readonly onPick: (place: string) => void;
}) {
  return (
    <>
      <div className="pt-[var(--safe-top,env(safe-area-inset-top))]">
        <SidebarHeader
          end={
            <SidebarClose
              aria-label="Close Computers"
              className="md:hidden"
              render={<Button variant="ghost" size="icon" />}
            >
              <XIcon aria-hidden />
            </SidebarClose>
          }
        >
          Bookmarks
        </SidebarHeader>
      </div>
      <div
        data-sidebar-scroll
        className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-2 pt-3 pb-[calc(1rem+var(--safe-bottom,env(safe-area-inset-bottom)))]"
      >
        <ul className="flex flex-col gap-0.5">
          {places.map((place) => (
            <Computer
              key={place.key}
              place={place}
              current={place.key === picked}
              onPick={() => onPick(place.key)}
            />
          ))}
        </ul>
      </div>
    </>
  );
}
