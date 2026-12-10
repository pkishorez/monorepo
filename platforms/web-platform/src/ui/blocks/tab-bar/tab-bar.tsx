import { renderElement } from '@ui-sdk/react/primitive';
import type { RenderProp } from '@ui-sdk/react/primitive';
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type {
  ComponentProps,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from 'react';
import { cn } from '../../foundations/index.ts';
import {
  BADGE_CLASS,
  BAR_CLASS,
  CIRCLE_CLASS,
  CIRCLE_ITEM_CLASS,
  GROUP_CLASS,
  ICON_CLASS,
  ITEM_CLASS,
  PILL_CLASS,
} from './styles.ts';

/*
 * A bar of tabs for a phone's thumb: capsules of tabs with a pill under
 * the current one, and tabs on their own as circles, such as Settings at
 * the end. It is a row in the flow, not fixed: the app puts it last in a
 * column that fills the screen, and it sits at the foot. On a wide screen
 * the app shows something else, or this, as it likes.
 *
 * It holds no state. The app marks the tab it is on `current`, and each
 * tab is a button, or a router's link through `render`. A drag along a
 * capsule moves the pill under the finger, and letting go presses the tab
 * under it, so a link is followed as a tap would.
 */

const InGroup = createContext(false);

/** How far a finger moves before a press on a capsule is a drag of its pill, in px. */
const DRAG_AFTER = 6;

export type TabBarProps = ComponentProps<'nav'> & {
  /** What a screen reader calls the tabs: "Connect". */
  readonly 'aria-label': string;
};

/** The bar: `TabBarGroup`s and `TabBarItem`s in a row, clear of the home indicator. */
export function TabBar({ className, ...props }: TabBarProps) {
  return <nav {...props} className={cn(BAR_CLASS, className)} />;
}

type Drag = {
  readonly pointer: number;
  readonly from: number;
  readonly start: number;
  readonly moved: boolean;
};

type Placed = { readonly left: number; readonly width: number };

const ITEM = '[data-tab-bar-item]';

/**
 * A capsule of tabs, with a pill under the current one that slides as it
 * changes. A drag along it carries the pill, and letting go presses the tab
 * under it. Once its tabs no longer fit it scrolls sideways instead, and
 * keeps the current one in view.
 */
export function TabBarGroup({
  className,
  children,
  onClickCapture,
  ...props
}: ComponentProps<'div'>) {
  const box = useRef<HTMLDivElement>(null);
  const [placed, setPlaced] = useState<Placed | null>(null);
  const [dragged, setDragged] = useState<number | null>(null);
  const [overflows, setOverflows] = useState(false);
  const [single, setSingle] = useState(false);
  const drag = useRef<Drag | null>(null);
  const justDragged = useRef(false);

  const items = () =>
    Array.from(box.current?.querySelectorAll<HTMLElement>(ITEM) ?? []);

  const measure = useCallback(() => {
    const el = box.current;
    if (el === null) return;
    const all = Array.from(el.querySelectorAll<HTMLElement>(ITEM));
    setOverflows(el.scrollWidth > el.clientWidth + 1);
    setSingle(all.length === 1);
    const current = all.find(
      (item) => item.getAttribute('aria-current') === 'page',
    );
    setPlaced((was) =>
      current === undefined
        ? null
        : was?.left === current.offsetLeft && was.width === current.offsetWidth
          ? was
          : { left: current.offsetLeft, width: current.offsetWidth },
    );
  }, []);

  useLayoutEffect(measure);

  const left = placed?.left;
  const width = placed?.width;
  useLayoutEffect(() => {
    const el = box.current;
    if (el === null || !overflows) return;
    if (left === undefined || width === undefined) return;
    el.scrollLeft = left + width / 2 - el.clientWidth / 2;
  }, [overflows, left, width]);

  useLayoutEffect(() => {
    const el = box.current;
    if (el === null || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    props.onPointerDown?.(event);
    if (overflows || placed === null || event.button !== 0) return;
    drag.current = {
      pointer: event.pointerId,
      from: event.clientX,
      start: placed.left,
      moved: false,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    props.onPointerMove?.(event);
    const now = drag.current;
    const el = box.current;
    if (now === null || el === null || placed === null) return;
    if (now.pointer !== event.pointerId) return;
    const dx = event.clientX - now.from;
    if (!now.moved && Math.abs(dx) < DRAG_AFTER) return;
    if (!now.moved) {
      drag.current = { ...now, moved: true };
      el.setPointerCapture(event.pointerId);
    }
    const all = items();
    const first = all[0]?.offsetLeft ?? 0;
    const last = all.at(-1);
    const max =
      (last?.offsetLeft ?? 0) + (last?.offsetWidth ?? 0) - placed.width;
    setDragged(Math.min(max, Math.max(first, now.start + dx)));
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    props.onPointerUp?.(event);
    const now = drag.current;
    drag.current = null;
    if (now === null || !now.moved || dragged === null || placed === null) {
      setDragged(null);
      return;
    }
    const middle = dragged + placed.width / 2;
    const under = items().find(
      (item) =>
        middle >= item.offsetLeft &&
        middle < item.offsetLeft + item.offsetWidth,
    );
    setDragged(null);
    if (under?.getAttribute('aria-current') !== 'page') under?.click();
    justDragged.current = true;
    setTimeout(() => {
      justDragged.current = false;
    }, 0);
  };

  return (
    <div
      {...props}
      ref={box}
      data-overflows={overflows ? '' : undefined}
      data-single={single ? '' : undefined}
      className={cn(GROUP_CLASS, className)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={(event) => {
        props.onPointerCancel?.(event);
        drag.current = null;
        setDragged(null);
      }}
      onClickCapture={(event: ReactMouseEvent<HTMLDivElement>) => {
        onClickCapture?.(event);
        if (!justDragged.current) return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {placed !== null && (
        <span
          aria-hidden
          data-dragging={dragged === null ? undefined : ''}
          className={PILL_CLASS}
          style={{
            width: placed.width,
            transform: `translateX(${dragged ?? placed.left}px)`,
          }}
        />
      )}
      <InGroup value>{children}</InGroup>
    </div>
  );
}

export type TabBarItemProps = Omit<ComponentProps<'button'>, 'type'> & {
  /** Whether it is the tab the app is on. */
  readonly current?: boolean;
  /** A StatusDot on the icon's corner, only for a state worth saying. */
  readonly badge?: ReactNode;
  /** What it is drawn as, such as a router's link: `render={<Link to="/todos" />}`. A button by default. */
  readonly render?: RenderProp;
  /** Its icon, a Lucide icon drawn at 24px. Name it with `aria-label`. */
  readonly children: ReactNode;
};

/** One tab: in a `TabBarGroup` it rides the capsule's pill; on its own it is a circle. */
export function TabBarItem({
  current = false,
  badge,
  render,
  className,
  children,
  ...props
}: TabBarItemProps) {
  const grouped = useContext(InGroup);
  const item = renderElement(
    'button',
    {
      type: 'button',
      'aria-current': current ? 'page' : undefined,
      title: props['aria-label'],
      ...props,
      'data-tab-bar-item': '',
      className: cn(grouped ? ITEM_CLASS : CIRCLE_ITEM_CLASS, className),
      children: (
        <span className={ICON_CLASS}>
          {children}
          {badge !== undefined && badge !== null && badge !== false && (
            <span className={BADGE_CLASS}>{badge}</span>
          )}
        </span>
      ),
    },
    render,
  );
  return grouped ? item : <div className={CIRCLE_CLASS}>{item}</div>;
}
