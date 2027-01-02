import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Spinner } from '../../../components/spinner/index.ts';
import { cn } from '../../../foundations/index.ts';
import { heightsOf } from './heights.ts';
import { Jump } from './jump.tsx';
import { makeKeeper } from './keeper.ts';
import type { Away } from './keeper.ts';
import {
  COLUMN_CLASS,
  FIRST_CLASS,
  ITEM_CLASS,
  LIST_CLASS,
  OLDER_CLASS,
  ROOT_CLASS,
  SCROLLER_CLASS,
} from './styles.ts';
import type { Span } from './window.ts';

const LAST_ITEMS_DRAWN_FIRST = 12;

interface Keys {
  readonly from: string | null;
  readonly to: string | null;
}

const NEWEST: Keys = { from: null, to: null };

interface Drawn {
  readonly near: Keys;
  readonly far: Keys;
}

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
   * When it changes, that message glides to the middle of the view, with room
   * under it for the reply. What it is on first draw is not moved to.
   */
  readonly pinned?: string | null;
  /**
   * Names what it shows, the same each time it is opened.
   *
   * The heights of its messages are remembered under it, so opening it again
   * keeps every place.
   */
  readonly id?: string;
  /**
   * Whether a message stays loaded a little longer than others once it is out of view.
   *
   * For what is slow to come back, such as a page in a frame.
   */
  readonly keeps?: (item: T) => boolean;
  /** What screen readers call it. */
  readonly label?: string;
  /** Places it: it fills what holds it, which should be a flex column. */
  readonly className?: string;
};

type RowProps = {
  readonly id: string;
  readonly first: boolean;
  readonly hidden: boolean;
  readonly item: unknown;
  readonly draw: (item: never) => ReactNode;
  readonly watch: (row: HTMLDivElement) => () => void;
};

const Row = memo(function Row({
  id,
  first,
  hidden,
  item,
  draw,
  watch,
}: RowProps) {
  return (
    <div
      ref={watch}
      data-key={id}
      className={cn(first ? FIRST_CLASS : ITEM_CLASS, hidden && 'invisible')}
    >
      {draw(item as never)}
    </div>
  );
});

const keysOf = (keys: ReadonlyArray<string>, { from, to }: Span): Keys => ({
  from: keys[from]!,
  to: to === keys.length - 1 ? null : keys[to]!,
});

const spanOfKeys = (
  { from, to }: Keys,
  indexOf: ReadonlyMap<string, number>,
): Span | null => {
  const count = indexOf.size;
  if (count === 0) return null;
  const last = (to === null ? undefined : indexOf.get(to)) ?? count - 1;
  const known = from === null ? undefined : indexOf.get(from);
  const first = known ?? Math.max(0, last + 1 - LAST_ITEMS_DRAWN_FIRST);
  return { from: Math.min(first, last), to: last };
};

export function Transcript<T>({
  items,
  keyOf,
  children,
  hasOlder = false,
  onOlder,
  pinned,
  id,
  keeps,
  label = 'Messages',
  className,
}: TranscriptProps<T>) {
  const scroller = useRef<HTMLDivElement>(null);
  const column = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const latestKeys = useRef<ReadonlyArray<string>>([]);
  const [drawn, setDrawn] = useState<Drawn>({ near: NEWEST, far: NEWEST });
  const [away, setAway] = useState<Away>({ isAway: false, hasNew: false });
  const [isAsking, setAsking] = useState(false);
  const [keeper] = useState(() =>
    makeKeeper(heightsOf(id), {
      draw: (near, far) =>
        setDrawn({
          near: keysOf(latestKeys.current, near),
          far: keysOf(latestKeys.current, far),
        }),
      away: setAway,
      asking: setAsking,
    }),
  );

  const keys = useMemo(() => items.map(keyOf), [items, keyOf]);
  const indexOf = useMemo(
    () => new Map(keys.map((key, index) => [key, index])),
    [keys],
  );
  const near = spanOfKeys(drawn.near, indexOf);
  const far = spanOfKeys(drawn.far, indexOf);
  const isNear = (index: number) =>
    near !== null && index >= near.from && index <= near.to;
  const isDrawn = (item: T, index: number) =>
    isNear(index) || keeps?.(item) === true;
  const first = Math.min(near?.from ?? 0, far?.from ?? 0);
  const last = Math.max(near?.to ?? -1, far?.to ?? -1);

  useLayoutEffect(
    () =>
      keeper.attach({
        scroller: scroller.current!,
        column: column.current!,
        list: list.current!,
        room: room.current!,
      }),
    [keeper],
  );

  useLayoutEffect(() => {
    latestKeys.current = keys;
    keeper.drawn({ keys, indexOf, near, far, pinned, hasOlder, onOlder });
  });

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
              {isAsking && <Spinner label="Loading older messages" />}
            </div>
          )}
          <div ref={list} className={LIST_CLASS}>
            {items.slice(first, last + 1).flatMap((item, offset) => {
              const index = first + offset;
              return isDrawn(item, index)
                ? [
                    <Row
                      key={keys[index]}
                      id={keys[index]!}
                      first={index === 0}
                      hidden={!isNear(index)}
                      item={item}
                      watch={keeper.watch}
                      draw={children as (item: never) => ReactNode}
                    />,
                  ]
                : [];
            })}
          </div>
          <div ref={room} aria-hidden />
        </div>
      </div>
      <Jump {...away} onPress={keeper.toEnd} />
    </div>
  );
}
