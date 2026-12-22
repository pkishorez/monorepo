import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';

const MEANT_MS = 60;

const FIELDS = 'input,select,textarea,[contenteditable]';

export function useCount() {
  const [opened, setOpened] = useState<ReadonlySet<number>>(new Set());
  const open = useCallback((level: number) => {
    setOpened((now) => new Set(now).add(level));
    return () =>
      setOpened((now) => new Set([...now].filter((one) => one !== level)));
  }, []);
  let count = 1;
  while (opened.has(count)) count++;
  return { count, open };
}

const levelUnder = ({ target }: { readonly target: EventTarget }) => {
  const screen =
    target instanceof Element ? target.closest('[data-level]') : null;
  return screen === null ? null : Number(screen.getAttribute('data-level'));
};

export function useFront(count: number) {
  const [rested, setRested] = useState<{
    readonly level: number;
    readonly cursor: number | null;
    readonly count: number;
  } | null>(null);
  const under = useRef<number | null>(null);
  const waitsToLeave = useRef<number | null>(null);
  const meant = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const newest = count - 1;
  const held = rested?.count === count ? rested : null;
  const front = held?.level ?? newest;
  const cursor = useRef(0);

  const forget = useCallback(() => {
    clearTimeout(timer.current);
    meant.current = null;
  }, []);
  const showNewest = useCallback(() => {
    forget();
    waitsToLeave.current = under.current;
    setRested(null);
  }, [forget]);
  const leaves = useRef(new Map<number, () => void>());
  useEffect(() => forget, [forget]);
  useLayoutEffect(showNewest, [count, showNewest]);

  const goTo = (level: number, at: number | null) => {
    forget();
    setRested({ level, cursor: at, count });
  };
  const cursorIn = (event: MouseEvent<HTMLElement>) =>
    event.clientX - event.currentTarget.getBoundingClientRect().left;

  return {
    front,
    cursor: held?.cursor ?? null,
    showNewest,
    leaves,
    reached: {
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        if (event.pointerType !== 'mouse' || event.buttons !== 0) return;
        cursor.current = cursorIn(event);
        const level = levelUnder(event);
        under.current = level;
        if (level !== null && level === waitsToLeave.current) return;
        waitsToLeave.current = null;
        if (level === meant.current) return;
        forget();
        if (level === null || level === front) return;
        meant.current = level;
        timer.current = setTimeout(() => goTo(level, cursor.current), MEANT_MS);
      },
      onPointerLeave: () => {
        under.current = null;
        waitsToLeave.current = null;
        forget();
      },
      onClick: (event: MouseEvent<HTMLElement>) => {
        const level = levelUnder(event);
        if (level === null || !(event.target instanceof Element)) return;
        if (level < newest && event.target.closest('[aria-current=page]'))
          showNewest();
        else if (level !== front) goTo(level, cursorIn(event));
      },
      onContextMenu: (event: MouseEvent) => {
        const level = levelUnder(event);
        if (level === null || level === newest || event.defaultPrevented)
          return;
        if (event.target instanceof Element && event.target.closest(FIELDS))
          return;
        if (getSelection()?.isCollapsed === false) return;
        event.preventDefault();
        leaves.current.get(level + 1)?.();
      },
      onFocus: (event: FocusEvent) => {
        const level = levelUnder(event);
        if (level === null || level === front) return;
        if (event.target.matches(':focus-visible')) goTo(level, null);
      },
    },
  };
}
