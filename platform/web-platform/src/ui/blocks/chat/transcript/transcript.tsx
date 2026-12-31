import { ArrowDownIcon } from 'lucide-react';
import {
  memo,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Button } from '../../../components/button/index.ts';
import { Spinner } from '../../../components/spinner/index.ts';
import { cn } from '../../../foundations/index.ts';
import {
  COLUMN_CLASS,
  FIRST_CLASS,
  ITEM_CLASS,
  JUMP_CLASS,
  OLDER_CLASS,
  ROOT_CLASS,
  SCROLLER_CLASS,
} from './styles.ts';
import { guessOf, nextSpan, topsOf, type Span } from './window.ts';

const LAST_ITEMS_DRAWN_FIRST = 12;
const GUESSED_HEIGHT_PX = 160;
const PINNED_TOP_PX = 16;
const END_TOLERANCE_PX = 8;

type Anchor =
  | { readonly at: 'end' }
  | { readonly at: 'item'; readonly key: string; readonly offset: number };

const END: Anchor = { at: 'end' };

type Drawn = { readonly from: string | null; readonly to: string | null };

export type TranscriptProps<T> = {
  /** Every message the caller has, oldest first. */
  readonly items: ReadonlyArray<T>;
  /** A message's key, the same for as long as it is in the list. */
  readonly keyOf: (item: T) => string;
  /**
   * Draws one message, usually as a `Message`.
   *
   * Keep it the same function, so drawn messages are not drawn again.
   */
  readonly children: (item: T) => ReactNode;
  /** Whether there are older messages than the first. */
  readonly hasOlder?: boolean;
  /**
   * Asked for older messages as the view nears the top, once per first message.
   *
   * Return the Promise: it is asked again once it fails.
   */
  readonly onOlder?: () => unknown;
  /**
   * The key of the message the person just sent.
   *
   * When it changes, that message is put near the top of the view, with
   * room under it for the reply. What it is on first draw is not moved to.
   */
  readonly pinned?: string | null;
  /**
   * Keeps the view at the end while the reader is there, as a reply grows.
   *
   * Scrolled up, it stays where the reader is; back at the end, it follows
   * again.
   */
  readonly follow?: boolean;
  /** What screen readers call it. */
  readonly label?: string;
  /** Places it: it fills what holds it, which should be a flex column. */
  readonly className?: string;
};

type RowProps = {
  readonly id: string;
  readonly first: boolean;
  readonly item: unknown;
  readonly draw: (item: never) => ReactNode;
};

const Row = memo(function Row({ id, first, item, draw }: RowProps) {
  return (
    <div data-key={id} className={first ? FIRST_CLASS : ITEM_CLASS}>
      {draw(item as never)}
    </div>
  );
});

const scaleOf = (element: HTMLElement) =>
  element.offsetHeight === 0
    ? 1
    : element.getBoundingClientRect().height / element.offsetHeight || 1;

const messageIn = (row: HTMLElement) =>
  (row.firstElementChild as HTMLElement | null) ?? row;

type Live = {
  anchor: Anchor;
  seen: number;
  size: string;
  tall: number;
  heights: Map<string, number>;
  guess: number;
  guessed: boolean;
  keys: ReadonlyArray<string>;
  span: Span | null;
  pin: string | null;
  pinWanted: string | null;
  pinnedProp: string | null | undefined;
  asked: string | null;
  atEnd: boolean;
  hasOlder: boolean;
  onOlder: (() => unknown) | undefined;
  follow: boolean;
};

export function Transcript<T>({
  items,
  keyOf,
  children,
  hasOlder = false,
  onOlder,
  pinned,
  follow = false,
  label = 'Messages',
  className,
}: TranscriptProps<T>) {
  const scroller = useRef<HTMLDivElement>(null);
  const column = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState<Drawn>({ from: null, to: null });
  const [atEnd, setAtEnd] = useState(true);
  const [asking, setAsking] = useState(false);
  const live = useRef<Live>({
    anchor: END,
    seen: 0,
    size: '',
    tall: 0,
    heights: new Map(),
    guess: GUESSED_HEIGHT_PX,
    guessed: false,
    keys: [],
    span: null,
    pin: null,
    pinWanted: null,
    pinnedProp: pinned,
    asked: null,
    atEnd: true,
    hasOlder,
    onOlder,
    follow,
  }).current;

  const keys = useMemo(() => items.map(keyOf), [items, keyOf]);
  const indexOf = useMemo(
    () => new Map(keys.map((key, index) => [key, index])),
    [keys],
  );
  const count = keys.length;
  const to =
    drawn.to === null ? count - 1 : (indexOf.get(drawn.to) ?? count - 1);
  const from = Math.min(
    drawn.from === null
      ? Math.max(0, count - LAST_ITEMS_DRAWN_FIRST)
      : (indexOf.get(drawn.from) ?? Math.max(0, to - LAST_ITEMS_DRAWN_FIRST)),
    Math.max(to, 0),
  );
  const sameItemsAsLastDraw =
    keys.length === live.keys.length && keys[0] === live.keys[0];
  const guessed = sameItemsAsLastDraw && live.guessed;
  const guess = guessed ? live.guess : guessOf(live.heights, GUESSED_HEIGHT_PX);
  const tops = topsOf(keys, live.heights, guess);
  const above = count === 0 ? 0 : tops[from]!;
  const below = count === 0 ? 0 : tops[count]! - tops[to + 1]!;

  const update = (why: 'drawn' | 'resized' | 'scrolled') => {
    const outer = scroller.current;
    const inner = list.current;
    if (!outer || !inner) return;
    if (outer.clientHeight === 0) {
      live.size = '';
      return;
    }
    const scale = scaleOf(outer);
    const boxOf = (element: HTMLElement) => {
      const { top, bottom, height } = element.getBoundingClientRect();
      return {
        top: top / scale,
        bottom: bottom / scale,
        height: height / scale,
      };
    };
    const mounted = new Map<string, HTMLElement>();
    for (const child of inner.children) {
      const element = child as HTMLElement;
      const key = element.dataset.key;
      if (key === undefined) continue;
      mounted.set(key, element);
      live.heights.set(key, boxOf(element).height);
    }
    const viewTop = () => boxOf(outer).top;

    const record = () => {
      const top = viewTop();
      for (const element of mounted.values()) {
        const box = boxOf(element);
        if (box.bottom <= top) continue;
        live.anchor = {
          at: 'item',
          key: element.dataset.key!,
          offset: box.top - top,
        };
        return;
      }
    };

    const layRoom = () => {
      const pinnedElement = live.pin === null ? null : mounted.get(live.pin);
      const spacer = room.current;
      const content = column.current;
      if (!pinnedElement || !spacer || !content) return;
      const message = messageIn(pinnedElement);
      const now = boxOf(spacer).height;
      const under = boxOf(content).bottom - now - boxOf(message).top;
      const wanted = Math.max(0, outer.clientHeight - PINNED_TOP_PX - under);
      if (Math.abs(wanted - now) >= 0.5) spacer.style.height = `${wanted}px`;
    };

    const restore = (staysAtEnd: boolean) => {
      const most = outer.scrollHeight - outer.clientHeight;
      let target: number;
      if (live.anchor.at === 'end' || staysAtEnd) target = most;
      else {
        const element = mounted.get(live.anchor.key);
        if (!element) return record();
        target =
          outer.scrollTop + boxOf(element).top - viewTop() - live.anchor.offset;
      }
      target = Math.min(Math.max(target, 0), most);
      if (Math.abs(target - outer.scrollTop) >= 0.5) outer.scrollTop = target;
    };

    const takePin = () => {
      const key = live.pinWanted;
      if (key === null) return true;
      const element = mounted.get(key);
      if (!element) {
        if (!indexOf.has(key)) return true;
        setDrawn({ from: key, to: null });
        return false;
      }
      live.pinWanted = null;
      live.pin = key;
      live.anchor = {
        at: 'item',
        key,
        offset:
          PINNED_TOP_PX - (boxOf(messageIn(element)).top - boxOf(element).top),
      };
      return true;
    };

    const most = outer.scrollHeight - outer.clientHeight;
    const browserCutToEnd =
      live.seen > most + 0.5 && Math.abs(outer.scrollTop - most) < 1;
    const isShorter = outer.clientHeight < live.tall;
    live.tall = outer.clientHeight;
    const size = `${outer.clientWidth} ${outer.clientHeight}`;
    const isShownAgain = live.size === '';
    const isResized = size !== live.size;
    live.size = size;
    const moved =
      !browserCutToEnd &&
      !isResized &&
      Math.abs(outer.scrollTop - live.seen) >= 1;
    if (why === 'scrolled' && !isShownAgain) {
      if (moved) record();
    } else {
      if (moved) record();
      if (!takePin()) return;
      layRoom();
      const keepsEnd = isShorter && live.atEnd;
      restore(keepsEnd || (live.follow && live.atEnd));
      if (keepsEnd && live.anchor.at === 'item') record();
    }
    live.seen = outer.scrollTop;

    const listTop = boxOf(inner).top - viewTop() + outer.scrollTop;
    const view = {
      top: outer.scrollTop - listTop,
      bottom: outer.scrollTop - listTop + outer.clientHeight,
    };
    const next = nextSpan(
      topsOf(live.keys, live.heights, live.guess),
      live.span,
      view,
      outer.clientHeight,
    );
    const same =
      next === null ||
      (live.span !== null &&
        next.from === live.span.from &&
        next.to === live.span.to);
    if (!same)
      setDrawn({
        from: live.keys[next.from]!,
        to: next.to === live.keys.length - 1 ? null : live.keys[next.to]!,
      });

    const first = live.keys[0];
    if (
      live.hasOlder &&
      live.onOlder &&
      first !== undefined &&
      live.asked !== first &&
      outer.scrollTop < outer.clientHeight
    ) {
      live.asked = first;
      setAsking(true);
      Promise.resolve(live.onOlder()).then(
        () => setAsking(false),
        () => {
          setAsking(false);
          if (live.asked === first) live.asked = null;
        },
      );
    }

    const end =
      outer.scrollHeight - outer.clientHeight - outer.scrollTop <=
      END_TOLERANCE_PX;
    if (end !== live.atEnd) {
      live.atEnd = end;
      setAtEnd(end);
    }
  };
  const latest = useRef(update);

  useLayoutEffect(() => {
    latest.current = update;
    live.keys = keys;
    if (!guessed) {
      live.guess = guess;
      live.guessed = live.heights.size > 0;
    }
    live.span = count === 0 ? null : { from, to };
    live.hasOlder = hasOlder;
    live.onOlder = onOlder;
    live.follow = follow;
    if (pinned !== live.pinnedProp) {
      live.pinnedProp = pinned;
      if (pinned != null) live.pinWanted = pinned;
    }
    update('drawn');
  });

  useLayoutEffect(() => {
    const outer = scroller.current;
    const inner = list.current;
    if (!outer || !inner) return;
    const scrolled = () => latest.current('scrolled');
    const resized =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => latest.current('resized'));
    resized?.observe(outer);
    resized?.observe(inner);
    outer.addEventListener('scroll', scrolled, { passive: true });
    return () => {
      resized?.disconnect();
      outer.removeEventListener('scroll', scrolled);
    };
  }, []);

  const toEnd = () => {
    const outer = scroller.current;
    if (!outer) return;
    live.anchor = END;
    outer.scrollTop = outer.scrollHeight;
    live.seen = outer.scrollTop;
    update('drawn');
  };

  return (
    <div className={cn(ROOT_CLASS, className)}>
      <div
        ref={scroller}
        role="log"
        aria-label={label}
        className={SCROLLER_CLASS}
      >
        <div ref={column} className={COLUMN_CLASS}>
          {hasOlder && (
            <div className={OLDER_CLASS}>
              {asking && <Spinner label="Loading older messages" />}
            </div>
          )}
          <div ref={list} style={{ paddingTop: above, paddingBottom: below }}>
            {count > 0 &&
              items
                .slice(from, to + 1)
                .map((item, index) => (
                  <Row
                    key={keys[from + index]}
                    id={keys[from + index]!}
                    first={from + index === 0}
                    item={item}
                    draw={children as (item: never) => ReactNode}
                  />
                ))}
          </div>
          <div ref={room} aria-hidden />
        </div>
      </div>
      {!atEnd && (
        <div className={JUMP_CLASS}>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Go to the latest message"
            onClick={toEnd}
          >
            <ArrowDownIcon aria-hidden />
          </Button>
        </div>
      )}
    </div>
  );
}
