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

/*
 * A conversation's messages, as many as it has, drawn a few at a time.
 *
 * - It opens at the end, on the last page the caller has.
 * - Near the top it asks for older ones (`onOlder`), and as they arrive
 *   above, what is on the screen stays where it was.
 * - Only the messages within a screen or so of the view are drawn; the
 *   rest are room of the height they were measured at, or a guess, so
 *   thousands of them cost what a few do.
 * - It never scrolls by itself. As a reply grows, as a message is
 *   measured again, as older ones arrive, the message at the top of the
 *   view stays exactly where it is. The one move it makes: when the
 *   person sends (`pinned`), their message goes near the top with room
 *   under it, and the reply fills that room downward. Away from the end,
 *   a button goes back there.
 *
 * How it stays still: where the reader is, is one anchor, the message at
 * the top of the view and how far down it starts. Every scroll of the
 * reader's sets it; after anything else moves (a message drawn, measured,
 * added, or the room under the pinned one), the view is put back so that
 * message is where the anchor says. The browser's own keeping
 * (`overflow-anchor`) is off, as Safari has none and two keepers fight.
 */

/** How many of the last items are drawn before anything is measured. */
const FIRST_DRAWN = 12;

/** What an item is taken to be before any is measured, in px. */
const GUESS = 160;

/** How far below the view's top a sent message is put, in px. */
const PIN_TOP = 16;

/** This close to the end, in px, is the end: no button back to it. */
const AT_END = 8;

type Anchor =
  | { readonly at: 'end' }
  | { readonly at: 'item'; readonly key: string; readonly offset: number };

const END: Anchor = { at: 'end' };

/** The items drawn, by key: from `from`, to `to` or, with null, to the end. */
type Drawn = { readonly from: string | null; readonly to: string | null };

export type TranscriptProps<T> = {
  /** Every message the caller has, oldest first. */
  readonly items: ReadonlyArray<T>;
  /** A message's key, the same for as long as it is in the list. */
  readonly keyOf: (item: T) => string;
  /** Draws one message, usually as a `Message`. Keep it the same function, so drawn messages are not drawn again. */
  readonly children: (item: T) => ReactNode;
  /** Whether there are older messages than the first. */
  readonly hasOlder?: boolean;
  /**
   * Asked for older messages as the view nears the top, once per first
   * message. Return the Promise: it is asked again once it fails.
   */
  readonly onOlder?: () => unknown;
  /**
   * The key of the message the person just sent. When it changes, that
   * message is put near the top of the view, with room under it for the
   * reply. What it is on first draw is not moved to.
   */
  readonly pinned?: string | null;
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

/** One message, drawn again only when it, or how messages are drawn, changes. */
const Row = memo(function Row({ id, first, item, draw }: RowProps) {
  return (
    <div data-key={id} className={first ? FIRST_CLASS : ITEM_CLASS}>
      {draw(item as never)}
    </div>
  );
});

/** The message a row holds, under the room above it. */
const messageIn = (row: HTMLElement) =>
  (row.firstElementChild as HTMLElement | null) ?? row;

/** What the transcript keeps between draws, out of React's state: none of it is drawn. */
type Live = {
  anchor: Anchor;
  /** The scroll the transcript last saw or set: a scroll elsewhere is the reader's. */
  seen: number;
  heights: Map<string, number>;
  /** The guess the room was drawn with, and whether any item was measured for it. */
  guess: number;
  guessed: boolean;
  keys: ReadonlyArray<string>;
  /** The items drawn, by index, as last drawn. */
  span: Span | null;
  /** The message drawn near the top on send, and one waiting to be. */
  pin: string | null;
  pinWanted: string | null;
  pinnedProp: string | null | undefined;
  /** The first message when older ones were last asked for. */
  asked: string | null;
  atEnd: boolean;
  hasOlder: boolean;
  onOlder: (() => unknown) | undefined;
};

export function Transcript<T>({
  items,
  keyOf,
  children,
  hasOlder = false,
  onOlder,
  pinned,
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
    heights: new Map(),
    guess: GUESS,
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
      ? Math.max(0, count - FIRST_DRAWN)
      : (indexOf.get(drawn.from) ?? Math.max(0, to - FIRST_DRAWN)),
    Math.max(to, 0),
  );
  // The guess changes only as items come or go, never as one grows, so
  // the room for thousands of unmeasured items doesn't shift with a reply.
  const sameItems =
    keys.length === live.keys.length && keys[0] === live.keys[0];
  const guessed = sameItems && live.guessed;
  const guess = guessed ? live.guess : guessOf(live.heights, GUESS);
  const tops = topsOf(keys, live.heights, guess);
  const above = count === 0 ? 0 : tops[from]!;
  const below = count === 0 ? 0 : tops[count]! - tops[to + 1]!;

  // Everything that moves the view or changes what is drawn, in one place;
  // a new closure each draw, so it reads this draw's props.
  const update = (why: 'drawn' | 'resized' | 'scrolled') => {
    const outer = scroller.current;
    const inner = list.current;
    if (!outer || !inner || outer.clientHeight === 0) return;
    const mounted = new Map<string, HTMLElement>();
    for (const child of inner.children) {
      const element = child as HTMLElement;
      const key = element.dataset.key;
      if (key === undefined) continue;
      mounted.set(key, element);
      live.heights.set(key, element.getBoundingClientRect().height);
    }
    const viewTop = () => outer.getBoundingClientRect().top;

    /** The message at the top of the view, and how far down it starts. */
    const record = () => {
      const top = viewTop();
      for (const element of mounted.values()) {
        const box = element.getBoundingClientRect();
        if (box.bottom <= top) continue;
        live.anchor = {
          at: 'item',
          key: element.dataset.key!,
          offset: box.top - top,
        };
        return;
      }
    };

    /** Room under the pinned message, so it can stand near the top. */
    const layRoom = () => {
      const pinnedElement = live.pin === null ? null : mounted.get(live.pin);
      const spacer = room.current;
      const content = column.current;
      if (!pinnedElement || !spacer || !content) return;
      const message = messageIn(pinnedElement);
      const now = spacer.getBoundingClientRect().height;
      const under =
        content.getBoundingClientRect().bottom -
        now -
        message.getBoundingClientRect().top;
      const wanted = Math.max(0, outer.clientHeight - PIN_TOP - under);
      if (Math.abs(wanted - now) >= 0.5) spacer.style.height = `${wanted}px`;
    };

    /** Puts the view back at the anchor. */
    const restore = () => {
      const most = outer.scrollHeight - outer.clientHeight;
      let target: number;
      if (live.anchor.at === 'end') target = most;
      else {
        const element = mounted.get(live.anchor.key);
        if (!element) return record();
        target =
          outer.scrollTop +
          element.getBoundingClientRect().top -
          viewTop() -
          live.anchor.offset;
      }
      target = Math.min(Math.max(target, 0), most);
      if (Math.abs(target - outer.scrollTop) >= 0.5) outer.scrollTop = target;
    };

    /**
     * A message just sent becomes the anchor, near the top. False while
     * it is in the list but not drawn: it is drawn first.
     */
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
          PIN_TOP -
          (messageIn(element).getBoundingClientRect().top -
            element.getBoundingClientRect().top),
      };
      return true;
    };

    // When the view grows, as when the composer under it gets shorter, the
    // browser cuts the scroll to the new end: that move is not the reader's.
    const most = outer.scrollHeight - outer.clientHeight;
    const cut = live.seen > most + 0.5 && Math.abs(outer.scrollTop - most) < 1;
    const moved = !cut && Math.abs(outer.scrollTop - live.seen) >= 1;
    if (why === 'scrolled') {
      if (moved) record();
    } else {
      if (moved && live.anchor.at === 'item') record();
      if (!takePin()) return;
      layRoom();
      restore();
    }
    live.seen = outer.scrollTop;

    const listTop =
      inner.getBoundingClientRect().top - viewTop() + outer.scrollTop;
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
    else if (live.anchor.at === 'end' && why !== 'scrolled' && next !== null)
      record();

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
      outer.scrollHeight - outer.clientHeight - outer.scrollTop <= AT_END;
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
