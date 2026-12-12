import { useEffect, useRef, useState } from 'react';
import { Mark } from '@kestack/brand/react';
import { Router, useRouter } from '@kestack/kabuki/routing';
import {
  TabBar,
  TabBarGroup,
  TabBarItem,
} from '@kestack/web-platform/ui/blocks/tab-bar';
import { PACKAGES, router } from '../../../pages/index.ts';
import type { Route } from '../../../pages/index.ts';
import { PackageMark } from './brand.tsx';
import { packageAt, packageRoute } from './package-link.tsx';

const SCROLL_TO_SMALLEST_PX = 120;

const SMALLEST = { scale: 0.84, sink: 6 };

function useFollowScroll(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (el === null) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let last = scrollY;
    let drawn = 0;
    let frame = 0;
    const draw = () => {
      frame = 0;
      const p = still.matches ? Math.round(drawn) : drawn;
      el.style.transform = `translateY(${p * SMALLEST.sink}px) scale(${1 - p * (1 - SMALLEST.scale)})`;
    };
    const onScroll = () => {
      const now = Math.max(0, scrollY);
      drawn =
        now === 0
          ? 0
          : Math.min(
              1,
              Math.max(0, drawn + (now - last) / SCROLL_TO_SMALLEST_PX),
            );
      last = now;
      if (frame === 0) frame = requestAnimationFrame(draw);
    };
    addEventListener('scroll', onScroll, { passive: true });
    return () => {
      removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [ref]);
}

function useEdges(ref: React.RefObject<HTMLElement | null>) {
  const [edges, setEdges] = useState({ start: false, end: false });
  useEffect(() => {
    const el = ref.current?.firstElementChild;
    if (!el) return;
    const measure = () => {
      const start = el.scrollLeft > 1;
      const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
      setEdges((was) =>
        was.start === start && was.end === end ? was : { start, end },
      );
    };
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      el.removeEventListener('scroll', measure);
      observer.disconnect();
    };
  }, [ref]);
  return edges;
}

const FADE_PX = 20;

export function PackageTabs() {
  const { route } = useRouter<Route>();
  const here = packageAt(route);
  const bar = useRef<HTMLElement>(null);
  const row = useRef<HTMLDivElement>(null);
  useFollowScroll(bar);
  const { start, end } = useEdges(row);
  const flat = 'border-0 bg-transparent shadow-none rounded-full mr-0';
  return (
    <TabBar
      ref={bar}
      aria-label="ke stack"
      className="sticky bottom-0 z-sticky origin-bottom bg-transparent will-change-transform lg:hidden"
    >
      <div className="mx-auto flex h-16 min-w-0 items-center rounded-full border-(length:--hairline) border-border bg-muted p-1.5 shadow-[0_10px_30px_-12px_rgb(0_0_0/0.45)]">
        <TabBarGroup className={`h-full shrink-0 ${flat}`}>
          <TabBarItem
            aria-label="ke stack"
            current={here === undefined}
            render={<Router.Link to={router.Home()} />}
            className="in-data-single:w-16"
          >
            <Mark id="stack" bare />
          </TabBarItem>
        </TabBarGroup>
        <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-border" />
        <div ref={row} className="-my-1.5 flex h-16 min-w-0">
          <TabBarGroup
            className={`h-full min-w-0 p-0 ${flat}`}
            style={{
              maskImage: `linear-gradient(to right, transparent, black ${start ? FADE_PX : 0}px, black calc(100% - ${end ? FADE_PX : 0}px), transparent)`,
            }}
          >
            {PACKAGES.map((entry) => (
              <TabBarItem
                key={entry.id}
                aria-label={entry.name}
                current={entry.id === here}
                render={<Router.Link to={packageRoute(entry.id)} />}
              >
                <PackageMark id={entry.id} bare />
              </TabBarItem>
            ))}
          </TabBarGroup>
        </div>
      </div>
    </TabBar>
  );
}
