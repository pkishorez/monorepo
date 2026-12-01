import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

const HOLD_MS = 1500;

const HANDS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

const OVERSCAN = 800;

const FIRST = 24;

export const offsetsOf = (count: number, height: (index: number) => number) => {
  const offsets = new Float64Array(count + 1);
  for (let index = 0; index < count; index += 1)
    offsets[index + 1] = offsets[index]! + height(index);
  return offsets;
};

export const indexAt = (offsets: Float64Array, px: number) => {
  const count = offsets.length - 1;
  if (count <= 0) return 0;
  let low = 0;
  let high = count - 1;
  let found = 0;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (offsets[middle]! <= px) {
      found = middle;
      low = middle + 1;
    } else high = middle - 1;
  }
  return found;
};

export const rangeOf = (
  offsets: Float64Array,
  top: number,
  bottom: number,
  overscan: number,
) => {
  const count = offsets.length - 1;
  if (count <= 0 || bottom + overscan < 0 || top - overscan > offsets[count]!)
    return { start: 0, end: 0 };
  const start = indexAt(offsets, top - overscan);
  const end = indexAt(offsets, bottom + overscan) + 1;
  return { start, end: Math.min(count, end) };
};

export type Windowed = ReturnType<typeof useWindowed>;

export function useWindowed({
  count,
  keyOf,
  estimate,
  scroller,
  live,
  onTop,
}: {
  readonly count: number;
  readonly keyOf: (index: number) => string;
  readonly estimate: (index: number) => number;
  readonly scroller: RefObject<HTMLElement | null>;
  readonly live: boolean;
  readonly onTop?: ((index: number) => void) | undefined;
}) {
  const list = useRef<HTMLDivElement | null>(null);
  const heights = useRef(new Map<string, number>());
  const [measured, setMeasured] = useState(0);
  const [range, setRange] = useState({ start: 0, end: Math.min(count, FIRST) });

  const offsets = useMemo(
    () =>
      offsetsOf(
        count,
        (index) => heights.current.get(keyOf(index)) ?? estimate(index),
      ),
    [count, keyOf, estimate, measured],
  );
  const latest = useRef({ offsets, keyOf, estimate, live, onTop });
  latest.current = { offsets, keyOf, estimate, live, onTop };
  const top = useRef(-1);
  const held = useRef<{
    readonly index: number;
    readonly until: number;
  } | null>(null);

  const view = () => {
    const element = list.current;
    const holder = scroller.current;
    if (element === null || holder === null) return null;
    const box = holder.getBoundingClientRect();
    if (box.height === 0) return null;
    const at = element.getBoundingClientRect().top;
    return { top: box.top - at, bottom: box.bottom - at };
  };
  const jump = (index: number) => {
    const element = list.current;
    const holder = scroller.current;
    const offset = latest.current.offsets[index];
    if (element === null || holder === null || offset === undefined) return;
    const at = element.getBoundingClientRect().top + offset;
    holder.scrollTo({
      top: holder.scrollTop + at - holder.getBoundingClientRect().top,
      behavior: 'instant',
    });
  };
  const update = () => {
    if (!latest.current.live) return;
    const seen = view();
    if (seen === null) return;
    const next = rangeOf(
      latest.current.offsets,
      seen.top,
      seen.bottom,
      OVERSCAN,
    );
    setRange((was) =>
      was.start === next.start && was.end === next.end ? was : next,
    );
    const first = seen.top <= 0 ? 0 : indexAt(latest.current.offsets, seen.top);
    const hold = held.current;
    if (hold !== null && performance.now() > hold.until) held.current = null;
    else if (hold !== null) {
      if (first !== hold.index) jump(hold.index);
      return;
    }
    if (first !== top.current) {
      top.current = first;
      latest.current.onTop?.(first);
    }
  };
  const updateLater = useRef(update);
  updateLater.current = update;

  useLayoutEffect(update, [offsets, live]);
  useEffect(() => {
    const holder = scroller.current;
    if (holder === null) return;
    let frame = 0;
    const changed = () => {
      if (frame === 0)
        frame = requestAnimationFrame(() => {
          frame = 0;
          updateLater.current();
        });
    };
    const moved = () => {
      held.current = null;
    };
    holder.addEventListener('scroll', changed, { passive: true });
    for (const name of HANDS)
      holder.addEventListener(name, moved, { passive: true });
    const resized =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(changed);
    resized?.observe(holder);
    return () => {
      cancelAnimationFrame(frame);
      holder.removeEventListener('scroll', changed);
      for (const name of HANDS) holder.removeEventListener(name, moved);
      resized?.disconnect();
    };
  }, [scroller]);

  const [observer] = useState(() =>
    typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver((entries) => {
          const { offsets, keyOf, estimate } = latest.current;
          const seen = view();
          let changed = false;
          let shift = 0;
          for (const entry of entries) {
            const element = entry.target as HTMLElement;
            const index = Number(element.dataset.index);
            const height =
              entry.borderBoxSize?.[0]?.blockSize ?? element.offsetHeight;
            if (!(height > 0) || !(index < offsets.length - 1)) continue;
            const key = keyOf(index);
            const was = heights.current.get(key) ?? estimate(index);
            heights.current.set(key, height);
            if (Math.abs(was - height) < 0.5) continue;
            changed = true;
            if (seen !== null && offsets[index]! + was <= seen.top)
              shift += height - was;
          }
          const holder = scroller.current;
          if (shift !== 0 && holder !== null) holder.scrollTop += shift;
          if (changed) setMeasured((count) => count + 1);
        }),
  );
  useEffect(() => () => observer?.disconnect(), [observer]);

  const measure = useCallback(
    (element: HTMLElement | null) => {
      if (element === null || observer === null) return;
      observer.observe(element);
      return () => observer.unobserve(element);
    },
    [observer],
  );

  const end = Math.min(range.end, count);
  const start = Math.min(range.start, end);
  return {
    list,
    start,
    end,
    before: offsets[start] ?? 0,
    after: (offsets[count] ?? 0) - (offsets[end] ?? 0),
    measure,
    hold: (index: number) => {
      held.current = { index, until: performance.now() + HOLD_MS };
      jump(index);
      const settle = () => {
        if (held.current === null) return;
        updateLater.current();
        requestAnimationFrame(settle);
      };
      requestAnimationFrame(settle);
    },
    show: (index: number, behavior: ScrollBehavior, place = 1 / 3) => {
      const element = list.current;
      const holder = scroller.current;
      const offset = latest.current.offsets[index];
      if (element === null || holder === null || offset === undefined) return;
      const at = element.getBoundingClientRect().top + offset;
      const by =
        at - holder.getBoundingClientRect().top - holder.clientHeight * place;
      const far = Math.abs(by) > holder.clientHeight * 2;
      holder.scrollTo({
        top: holder.scrollTop + by,
        behavior: far ? 'instant' : behavior,
      });
    },
  };
}
