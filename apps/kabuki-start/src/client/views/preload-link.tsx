import { useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { Router } from '@kestack/kabuki/routing';
import type { Preload } from '@kestack/kabuki/routing/types';
import { CircleCheckIcon } from 'lucide-react';
import { Spinner } from '@kestack/web-platform/ui-deprecated/components/spinner';
import type { router } from '../../pages/index.ts';

const loads: Array<{ readonly start: number; readonly end: number }> = [];
const listeners = new Set<() => void>();
let observer: PerformanceObserver | undefined;

const subscribe = (changed: () => void) => {
  observer ??= new PerformanceObserver((list) => {
    for (const entry of list.getEntries())
      if (entry.name.includes('/_kabuki/load'))
        loads.push({
          start: entry.startTime,
          end: (entry as PerformanceResourceTiming).responseEnd,
        });
    for (const listener of listeners) listener();
  });
  observer.observe({ type: 'resource' });
  listeners.add(changed);
  return () => listeners.delete(changed);
};

const count = () => loads.length;

const ITEM_STALE_TIME = 30_000;

export function PreloadLink({
  to,
  preload,
  current,
  children,
}: {
  readonly to: typeof router.route.Type;
  readonly preload: Preload;
  readonly current: boolean;
  readonly children: ReactNode;
}) {
  useSyncExternalStore(subscribe, count, () => 0);
  const [hovered, setHovered] = useState<number | null>(null);
  const load =
    hovered === null ? undefined : loads.find((each) => each.start >= hovered);
  const fresh =
    load !== undefined && performance.now() - load.end < ITEM_STALE_TIME;
  const status = !preload
    ? 'Never preloads'
    : load
      ? `Ready in ${((load.end - load.start) / 1000).toFixed(1)} s`
      : hovered !== null
        ? 'Preloading…'
        : 'Hover to preload';
  return (
    <Router.Link
      to={to}
      preload={preload}
      aria-current={current ? 'page' : undefined}
      onPointerEnter={() => {
        if (preload && !fresh) setHovered(performance.now());
      }}
      className="flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 transition-colors duration-150 hover:bg-muted aria-[current=page]:bg-muted"
    >
      <span className="font-medium">{children}</span>
      <span
        className={`flex items-center gap-1.5 text-xs tabular-nums ${load ? 'text-foreground' : 'text-muted-foreground'}`}
      >
        {hovered !== null && !load && <Spinner className="size-3" />}
        {load && <CircleCheckIcon className="size-3.5 text-positive" />}
        {status}
      </span>
    </Router.Link>
  );
}
