import {
  createContext,
  use,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { useLive } from '../../../react/index.ts';
import { ID, WINDOW, elementOf, selectorOf } from './selector.ts';
import type { Position, Positions } from './selector.ts';
import { read, write } from './session.ts';
import type {
  HashScroll,
  ScrollLocation,
  ScrollRestorationOptions,
} from '../contract/index.ts';

export interface ScrollingProps {
  readonly options: ScrollRestorationOptions<never>;
  readonly at: ScrollLocation;
  readonly hash: string | undefined;
  readonly move: {
    readonly how: 'load' | 'push' | 'replace' | 'back' | 'forward';
    readonly resetScroll?: boolean | undefined;
    readonly hashScrollIntoView?: HashScroll | undefined;
  };
  readonly pending: boolean;
  readonly attached: boolean;
  readonly loaded: boolean;
  readonly children: ReactNode;
}

export const restores = (
  options: ScrollRestorationOptions<never>,
  route: unknown,
) =>
  typeof options.scrollRestoration === 'function'
    ? options.scrollRestoration({ route } as never)
    : options.scrollRestoration === true;

export const keyOf = (
  options: ScrollRestorationOptions<never>,
  at: ScrollLocation,
) => options.getScrollRestorationKey?.(at as never) ?? at.key;

interface Frame {
  readonly entry: (name: string) => Position | undefined;
  readonly keep: (name: string, anchor: unknown) => void;
  readonly key: string;
}

const FrameContext = createContext<Frame | undefined>(undefined);

export function Scrolling(props: ScrollingProps) {
  const live = useLive();
  const on = restores(props.options, props.at.route);
  const key = keyOf(props.options, props.at);
  const latest = useRef({ props, live, on });
  latest.current = { props, live, on };
  const [s] = useState(() => ({
    positions: undefined as Positions | undefined,
    read: false,
    key,
    ignore: false,
    last: undefined as string | undefined,
  }));
  const positions = () => {
    if (latest.current.props.attached && !s.read) {
      s.read = true;
      s.positions = joined(read(), s.positions ?? {});
    }
    return (s.positions ??= {});
  };
  const save = () => {
    if (latest.current.props.attached && s.positions) write(s.positions);
  };
  const [frame] = useState<Omit<Frame, 'key'>>(() => ({
    entry: (name) =>
      positions()[
        keyOf(latest.current.props.options, latest.current.props.at)
      ]?.[name],
    keep: (name, anchor) => {
      if (!latest.current.live || !latest.current.on) return;
      const kept = (positions()[s.key] ??= {});
      kept[name] = { ...here(name, kept[name]), anchor };
    },
  }));

  useLayoutEffect(() => {
    const scrolled = (event: Event) => {
      if (s.ignore || !latest.current.live || !latest.current.on) return;
      const target = event.target;
      const kept = (positions()[s.key] ??= {});
      let name: string;
      let position: Position;
      if (target === document || target === document.documentElement) {
        name = WINDOW;
        position = { scrollX, scrollY };
      } else if (target instanceof Element && target.isConnected) {
        name = selectorOf(target);
        position = { scrollX: target.scrollLeft, scrollY: target.scrollTop };
      } else return;
      const anchor = kept[name]?.anchor;
      kept[name] = anchor === undefined ? position : { ...position, anchor };
    };
    const hidden = () => {
      history.scrollRestoration = 'auto';
      save();
    };
    const shown = (event: PageTransitionEvent) => {
      if (event.persisted && latest.current.on)
        history.scrollRestoration = 'manual';
    };
    document.addEventListener('scroll', scrolled, {
      capture: true,
      passive: true,
    });
    addEventListener('pagehide', hidden);
    addEventListener('pageshow', shown);
    return () => {
      save();
      document.removeEventListener('scroll', scrolled, { capture: true });
      removeEventListener('pagehide', hidden);
      removeEventListener('pageshow', shown);
    };
  }, []);

  const manual = on && props.attached;
  useLayoutEffect(() => {
    if (!manual || !('scrollRestoration' in history)) return;
    const before = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    return () => {
      history.scrollRestoration = before;
    };
  }, [manual]);

  const settled = props.move.how !== 'load' || props.loaded;
  const move = `${key} ${props.move.how} ${props.hash ?? ''} ${props.at.path}`;
  useLayoutEffect(() => {
    if (!live || props.pending || !settled) return;
    const from = s.key;
    s.key = key;
    if (s.last === move) return;
    s.last = move;
    if (!on) return;
    const options = latest.current.props.options;
    const { how } = props.move;
    const reset = props.move.resetScroll !== false;
    const hashing = how === 'push' || how === 'replace';
    const hashScroll =
      props.move.hashScrollIntoView ??
      options.defaultHashScrollIntoView ??
      true;
    const kept = positions();
    let toTop: Set<Element> | undefined;
    const toTopElements = () =>
      (toTop ??= new Set(
        (options.scrollToTopSelectors ?? [])
          .filter((selector) => selector !== WINDOW)
          .map(elementOf)
          .filter((element): element is Element => element !== undefined),
      ));

    const before = kept[from];
    if (before && from !== key) {
      const after = (kept[key] ??= {});
      for (const name in before) {
        if (name === WINDOW) {
          if (reset) continue;
        } else {
          const element = elementOf(name);
          if (!element) continue;
          if (reset && toTopElements().has(element)) continue;
        }
        const { scrollX, scrollY } = before[name]!;
        after[name] ??= { scrollX, scrollY };
      }
    }

    {
      const behavior = options.scrollRestorationBehavior;
      const hash = props.hash;
      s.ignore = true;
      try {
        let windowRestored = false;
        if (reset) {
          const skipWindow = Boolean(hash && hashScroll && hashing);
          const tops = hash ? undefined : new Set(toTopElements());
          for (const name in kept[key] ?? {}) {
            const { scrollX: left, scrollY: top, anchor } = kept[key]![name]!;
            const itself = anchor !== undefined;
            if (name === WINDOW) {
              if (skipWindow) continue;
              if (!itself)
                scrollTo({ top, left, ...(behavior ? { behavior } : {}) });
              windowRestored = true;
            } else {
              const element = elementOf(name);
              if (!element) continue;
              if (!itself) {
                element.scrollLeft = left;
                element.scrollTop = top;
              }
              tops?.delete(element);
            }
          }
          if (!hash) {
            const origin = {
              top: 0,
              left: 0,
              ...(behavior ? { behavior } : {}),
            };
            if (!windowRestored) scrollTo(origin);
            for (const element of tops ?? []) element.scrollTo(origin);
          }
        }
        if (!windowRestored && hash && hashScroll)
          document
            .getElementById(hash)
            ?.scrollIntoView(hashScroll === true ? undefined : hashScroll);
      } finally {
        s.ignore = false;
      }
    }
  }, [move, props.pending, live, settled, on]);

  const drawn = useMemo<Frame>(() => ({ ...frame, key }), [frame, key]);
  return <FrameContext value={drawn}>{props.children}</FrameContext>;
}

const joined = (saved: Positions, since: Positions): Positions => {
  const all: Positions = { ...saved };
  for (const key in since) {
    const under = { ...saved[key] };
    for (const name in since[key])
      under[name] = { ...saved[key]?.[name], ...since[key]![name]! };
    all[key] = under;
  }
  return all;
};

const here = (name: string, before: Position | undefined): Position => {
  if (name === WINDOW) return { scrollX, scrollY };
  const element = elementOf(name);
  return element
    ? { scrollX: element.scrollLeft, scrollY: element.scrollTop }
    : { scrollX: before?.scrollX ?? 0, scrollY: before?.scrollY ?? 0 };
};

type Named =
  | { readonly id: string }
  | { readonly getElement: () => Element | Window | null | undefined };

const nameOf = (options: Named): string | undefined => {
  if ('id' in options) return `[${ID}="${options.id}"]`;
  const element = options.getElement();
  if (!element) return undefined;
  return element === window ? WINDOW : selectorOf(element as Element);
};

/**
 * Where an element, or the window, was scrolled on the entry drawn, as kept for
 * it, with the anchor it kept: for a list that restores itself, as a
 * virtualized one does.
 *
 * Name it by its `data-scroll-restoration-id`, or hand it over.
 */
export const useElementScrollRestoration = (
  options: Named,
): Position | undefined => {
  const frame = use(FrameContext);
  const name = frame && nameOf(options);
  return name === undefined ? undefined : frame!.entry(name);
};

/**
 * Keeps where a list that puts itself back is, in its own terms, as the item at
 * its top, under the entry drawn: `useElementScrollRestoration` reads it back
 * on that entry, and scroll restoration leaves the list to put itself there.
 *
 * Anything JSON holds; the same each render.
 */
export const useKeepScrollAnchor = (
  options: Named,
): ((anchor: unknown) => void) => {
  const latest = useRef({ options, frame: use(FrameContext) });
  latest.current = { options, frame: use(FrameContext) };
  return useCallback((anchor: unknown) => {
    const { options, frame } = latest.current;
    const name = frame && nameOf(options);
    if (name !== undefined) frame!.keep(name, anchor);
  }, []);
};
