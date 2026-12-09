import { XIcon } from 'lucide-react';
import {
  SidebarClose,
  SidebarGroup,
  SidebarHeader,
  SidebarLink,
  SidebarSection,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { Group, Listed } from '../logic/shared/index.ts';

function Instance({
  place,
  current,
  onPick,
}: {
  readonly place: Listed;
  readonly current: boolean;
  readonly onPick: () => void;
}) {
  return (
    <SidebarLink
      current={current}
      render={
        <SidebarClose className="w-full gap-2.5 text-left" onClick={onPick} />
      }
    >
      <StatusDot
        tone={place.reachable ? 'ready' : 'idle'}
        stale={!place.reachable}
      />
      <span className="min-w-0 flex-1 truncate">{place.name}</span>
      {!place.reachable && <span className="sr-only">, can’t be reached</span>}
      {place.open > 0 && (
        <span className="text-caption text-muted-foreground tabular-nums">
          <span className="sr-only">, </span>
          {place.open}
          <span className="sr-only"> open</span>
        </span>
      )}
    </SidebarLink>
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
      <SidebarHeader
        end={
          <SidebarClose
            data-autofocus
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
      <div
        data-sidebar-scroll
        className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-2 pt-2 pb-[calc(1rem+var(--safe-bottom,env(safe-area-inset-bottom)))]"
      >
        {groups.map((group) => (
          <SidebarSection
            key={group.id}
            title={group.computer}
            {...(group.away ? { path: 'Can’t be reached' } : {})}
          >
            <SidebarGroup>
              {group.places.map((place) => (
                <Instance
                  key={place.key}
                  place={place}
                  current={place.key === picked}
                  onPick={() => onPick(place.key)}
                />
              ))}
            </SidebarGroup>
          </SidebarSection>
        ))}
      </div>
    </>
  );
}
