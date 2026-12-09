import { CheckIcon, XIcon } from 'lucide-react';
import { useId } from 'react';
import {
  SidebarClose,
  SidebarHeader,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { Group, Listed } from '../logic/shared/index.ts';

const ROW =
  'flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-control outline-none touch-manipulation select-none [-webkit-tap-highlight-color:transparent] transition-colors duration-150 ease-out active:bg-foreground/5 pointer-coarse:active:delay-75 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:bg-foreground/[0.07] hover:bg-foreground/5 pointer-fine:min-h-10';

function Instance({
  place,
  current,
  quiet,
  onPick,
}: {
  readonly place: Listed;
  readonly current: boolean;
  readonly quiet: boolean;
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
        <span
          className={`min-w-0 flex-1 truncate ${place.reachable ? '' : 'text-muted-foreground'}`}
        >
          {place.name}
        </span>
        {!place.reachable && !quiet && (
          <span className="text-caption text-muted-foreground">Away</span>
        )}
        {!place.reachable && quiet && (
          <span className="sr-only">, can’t be reached</span>
        )}
        {place.open > 0 && (
          <span className="text-caption text-muted-foreground tabular-nums">
            <span className="sr-only">, </span>
            {place.open}
            <span className="sr-only"> open</span>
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

function Computer({
  group,
  picked,
  onPick,
}: {
  readonly group: Group;
  readonly picked: string | null;
  readonly onPick: (place: string) => void;
}) {
  const heading = useId();
  return (
    <section aria-labelledby={heading}>
      <h3
        id={heading}
        className="flex items-center gap-2 px-3 pb-1.5 text-caption font-medium text-muted-foreground"
      >
        <StatusDot tone={group.away ? 'idle' : 'ready'} stale={group.away} />
        <span className="min-w-0 truncate">
          {group.computer}
          {group.away && <span className="font-normal"> · Away</span>}
        </span>
      </h3>
      <ul className="flex flex-col gap-0.5">
        {group.places.map((place) => (
          <Instance
            key={place.key}
            place={place}
            current={place.key === picked}
            quiet={group.away}
            onPick={() => onPick(place.key)}
          />
        ))}
      </ul>
    </section>
  );
}

export function Instances({
  groups,
  picked,
  onPick,
}: {
  readonly groups: ReadonlyArray<Group>;
  readonly picked: string | null;
  readonly onPick: (place: string) => void;
}) {
  return (
    <>
      <div className="pt-[var(--safe-top,env(safe-area-inset-top))]">
        <SidebarHeader
          end={
            <SidebarClose
              aria-label="Close Instances"
              className="md:hidden"
              render={<Button variant="ghost" size="icon" />}
            >
              <XIcon aria-hidden />
            </SidebarClose>
          }
        >
          Todos
        </SidebarHeader>
      </div>
      <div
        data-sidebar-scroll
        className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-2 pt-3 pb-[calc(1rem+var(--safe-bottom,env(safe-area-inset-bottom)))]"
      >
        {groups.map((group) => (
          <Computer
            key={group.id}
            group={group}
            picked={picked}
            onPick={onPick}
          />
        ))}
      </div>
    </>
  );
}
