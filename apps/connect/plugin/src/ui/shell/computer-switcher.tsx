import { useContext } from 'react';
import type { ReactNode } from 'react';
import { CheckIcon, ChevronDownIcon, XIcon } from 'lucide-react';
import { GestureProvider, GestureZone } from '@kestack/use-gesture';
import {
  Sidebar,
  SidebarClose,
  SidebarHeader,
  SidebarPanel,
  SidebarTrigger,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import { feelHere } from '../frame/line.js';
import { HereContext } from './about/here.js';
import { whyOf } from '../working.js';

const ROW =
  'flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-control outline-none touch-manipulation select-none [-webkit-tap-highlight-color:transparent] transition-colors duration-150 ease-out active:bg-foreground/5 pointer-coarse:active:delay-75 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:bg-foreground/[0.07] hover:bg-foreground/5 pointer-fine:min-h-10';

export interface SwitcherComputer {
  readonly key: string;
  readonly computer: string;
  readonly reachable: boolean;
  readonly count: number;
}

export interface ComputerSwitcherProps {
  readonly title: string;
  readonly counted: string;
  readonly computers: ReadonlyArray<SwitcherComputer>;
  readonly picked: string | null;
  readonly onPick: (key: string) => void;
  readonly children: ReactNode;
}

const useBroken = (key: string) => {
  const computer = useContext(HereContext)?.session?.computers.find(
    ({ id }) => id === key,
  );
  return computer !== undefined && whyOf(computer) !== null;
};

function Row({
  place,
  counted,
  current,
  onPick,
}: {
  readonly place: SwitcherComputer;
  readonly counted: string;
  readonly current: boolean;
  readonly onPick: () => void;
}) {
  const broken = useBroken(place.key);
  return (
    <li>
      <SidebarClose
        data-sidebar-link=""
        aria-current={current ? 'page' : undefined}
        onClick={onPick}
        className={ROW}
      >
        <StatusDot
          tone={broken ? 'failed' : place.reachable ? 'ready' : 'idle'}
          stale={!broken && !place.reachable}
        />
        <span
          className={`min-w-0 flex-1 truncate ${place.reachable ? '' : 'text-muted-foreground'}`}
        >
          {place.computer}
        </span>
        {!place.reachable && (
          <span className="text-caption text-muted-foreground">
            {broken ? 'Not working' : 'Away'}
          </span>
        )}
        {place.count > 0 && (
          <span className="text-caption text-muted-foreground tabular-nums">
            <span className="sr-only">, </span>
            {place.count}
            <span className="sr-only"> {counted}</span>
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

function Panel({
  title,
  counted,
  computers,
  picked,
  onPick,
}: Omit<ComputerSwitcherProps, 'children'>) {
  return (
    <SidebarPanel
      aria-label="Computers"
      className="md:w-64 md:shrink-0 md:border-r md:border-border"
    >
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
          {title}
        </SidebarHeader>
      </div>
      <div
        data-sidebar-scroll
        className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-2 pt-3 pb-[calc(1rem+var(--safe-bottom,env(safe-area-inset-bottom)))]"
      >
        <ul className="flex flex-col gap-0.5">
          {computers.map((place) => (
            <Row
              key={place.key}
              place={place}
              counted={counted}
              current={place.key === picked}
              onPick={() => {
                feelHere('tick');
                onPick(place.key);
              }}
            />
          ))}
        </ul>
      </div>
    </SidebarPanel>
  );
}

export function ComputerSwitcher({
  children,
  ...panel
}: ComputerSwitcherProps) {
  if (panel.computers.length < 2)
    return <GestureProvider>{children}</GestureProvider>;
  return (
    <GestureProvider>
      <GestureZone className="flex h-full min-h-0">
        <Sidebar
          onOpenChange={(open: boolean) => {
            if (open) feelHere('snap');
          }}
        >
          <Panel {...panel} />
          <div className="min-w-0 flex-1">{children}</div>
        </Sidebar>
      </GestureZone>
    </GestureProvider>
  );
}

export function ComputerTitle({ computer }: { readonly computer: string }) {
  return (
    <>
      <SidebarTrigger
        aria-label={`${computer}. Show every Computer`}
        className="inline-flex max-w-full items-center gap-1.5 rounded-md text-left outline-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-opacity duration-150 ease-out select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:opacity-60"
      >
        <span className="truncate">{computer}</span>
        <ChevronDownIcon
          aria-hidden
          strokeWidth={2.25}
          className="mt-0.5 size-5 shrink-0 text-muted-foreground"
        />
      </SidebarTrigger>
      <span className="hidden md:inline">{computer}</span>
    </>
  );
}
