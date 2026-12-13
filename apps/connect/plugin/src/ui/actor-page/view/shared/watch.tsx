import { useContext, useLayoutEffect, useState } from 'react';
import {
  Watch as Page,
  type WatchProps as PageProps,
} from '@kestack/web-platform/ui/blocks/watch';
import { cn } from '@kestack/web-platform/ui/foundations';
import { SCREEN_EDGES, useImmersive } from '../../../shared/index.js';
import { PageContext } from './page-context.js';

export type WatchProps = Omit<PageProps, 'container'>;

const GAP = 8;

function useWatchRoom(layers: HTMLElement | null, minimized: boolean) {
  useLayoutEffect(() => {
    const root = document.documentElement.style;
    const mini = (layers ?? document.body).querySelector<HTMLElement>(
      '[data-slot="watch-mini"]',
    );
    if (!minimized || mini === null) {
      root.removeProperty('--watch-room');
      return;
    }
    const measure = () =>
      root.setProperty('--watch-room', `${mini.offsetHeight + GAP * 2}px`);
    measure();
    const sizes =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(measure);
    sizes?.observe(mini);
    return () => {
      sizes?.disconnect();
      root.removeProperty('--watch-room');
    };
  }, [layers, minimized]);
}

/**
 * Web Platform's Watch in the Hub.
 *
 * While it is a page it has the whole screen, so the Hub slides its tab bar
 * away and the page keeps to the screen's own edges; minimized, the tab bar
 * comes back and the mini player sits above it, and `--watch-room` says how
 * much room it takes, so what sits at the foot of a page can clear it. It is drawn over the App's
 * stacked pages, wherever the App puts it.
 */
export function Watch({
  minimized: kept,
  defaultMinimized = false,
  onMinimizedChange,
  pageClassName,
  ...props
}: WatchProps) {
  const { layers } = useContext(PageContext);
  const [own, setOwn] = useState(defaultMinimized);
  const minimized = kept ?? own;
  useImmersive(!minimized);
  useWatchRoom(layers, minimized);
  return (
    <Page
      {...props}
      minimized={minimized}
      onMinimizedChange={(next) => {
        if (kept === undefined) setOwn(next);
        onMinimizedChange?.(next);
      }}
      container={layers}
      pageClassName={cn(SCREEN_EDGES, pageClassName)}
    />
  );
}
