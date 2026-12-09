import { useLayoutEffect, useRef, useState } from 'react';
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from 'react';
import {
  BADGE_CLASS,
  BAR_CLASS,
  CAPSULE_CLASS,
  CAPSULE_TAB_CLASS,
  CIRCLE_CLASS,
  CIRCLE_TAB_CLASS,
  ICON_CLASS,
  INDICATOR_CLASS,
} from './styles.ts';
import type { TabShellTab } from './tab-shell.tsx';

const DRAG_AFTER = 6;

type Drag = {
  readonly pointer: number;
  readonly from: number;
  readonly start: number;
  readonly moved: boolean;
};

function Icon({ tab }: { readonly tab: TabShellTab }) {
  return (
    <span className={ICON_CLASS}>
      {tab.icon}
      {tab.badge !== undefined && tab.badge !== null && (
        <span data-badge="" className={BADGE_CLASS}>
          {tab.badge}
        </span>
      )}
    </span>
  );
}

/**
 * The tabs on a phone: the start tabs in a capsule, as wide as they
 * need, the current one in a darker pill that slides to it; the end tabs
 * each a circle at the right. While every start tab fits, a press may
 * slide along the capsule: the pill follows the finger and the tab under
 * it on release becomes current. When more tabs than fit, the capsule
 * scrolls sideways instead, so a slide is never both.
 */
export function CapsuleBar({
  label,
  start,
  end,
  current,
  onSelect,
}: {
  readonly label: string;
  readonly start: ReadonlyArray<TabShellTab>;
  readonly end: ReadonlyArray<TabShellTab>;
  readonly current: string;
  readonly onSelect: (id: string) => void;
}) {
  const capsule = useRef<HTMLDivElement>(null);
  const [placed, setPlaced] = useState<{ left: number; width: number } | null>(
    null,
  );
  const [dragged, setDragged] = useState<number | null>(null);
  const [overflows, setOverflows] = useState(false);
  const drag = useRef<Drag | null>(null);
  const index = start.findIndex((tab) => tab.id === current);

  useLayoutEffect(() => {
    const el = capsule.current;
    if (el === null) return;
    const measure = () => {
      setOverflows(el.scrollWidth > el.clientWidth + 1);
      const tab = el.querySelectorAll<HTMLElement>('[data-capsule-tab]')[index];
      setPlaced(
        tab === undefined
          ? null
          : { left: tab.offsetLeft, width: tab.offsetWidth },
      );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [index, start.length]);

  const tabs = () =>
    Array.from(
      capsule.current?.querySelectorAll<HTMLElement>('[data-capsule-tab]') ??
        [],
    );

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (overflows || placed === null || event.button !== 0) return;
    drag.current = {
      pointer: event.pointerId,
      from: event.clientX,
      start: placed.left,
      moved: false,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const now = drag.current;
    const el = capsule.current;
    if (now === null || el === null || placed === null) return;
    if (now.pointer !== event.pointerId) return;
    const dx = event.clientX - now.from;
    if (!now.moved && Math.abs(dx) < DRAG_AFTER) return;
    if (!now.moved) {
      drag.current = { ...now, moved: true };
      el.setPointerCapture(event.pointerId);
    }
    const all = tabs();
    const first = all[0]?.offsetLeft ?? 0;
    const last = all.at(-1);
    const max =
      (last?.offsetLeft ?? 0) + (last?.offsetWidth ?? 0) - placed.width;
    setDragged(Math.min(max, Math.max(first, now.start + dx)));
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const now = drag.current;
    drag.current = null;
    if (now === null || !now.moved || dragged === null || placed === null) {
      setDragged(null);
      return;
    }
    event.preventDefault();
    const middle = dragged + placed.width / 2;
    const under = tabs().findIndex(
      (tab) =>
        middle >= tab.offsetLeft && middle < tab.offsetLeft + tab.offsetWidth,
    );
    setDragged(null);
    const chosen = start[under];
    if (chosen !== undefined) onSelect(chosen.id);
  };

  const onClickCapture = (event: ReactMouseEvent) => {
    if (dragged !== null) event.stopPropagation();
  };

  return (
    <nav aria-label={label} className={BAR_CLASS}>
      {start.length > 0 && (
        <div
          ref={capsule}
          data-overflows={overflows ? '' : undefined}
          className={CAPSULE_CLASS}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            drag.current = null;
            setDragged(null);
          }}
          onClickCapture={onClickCapture}
        >
          {placed !== null && (
            <span
              aria-hidden
              data-dragging={dragged === null ? undefined : ''}
              className={INDICATOR_CLASS}
              style={{
                width: placed.width,
                transform: `translateX(${dragged ?? placed.left}px)`,
              }}
            />
          )}
          {start.map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-capsule-tab=""
              aria-current={tab.id === current ? 'page' : undefined}
              aria-label={tab.description ?? tab.label}
              title={tab.description ?? tab.label}
              onClick={() => onSelect(tab.id)}
              className={CAPSULE_TAB_CLASS}
            >
              <Icon tab={tab} />
            </button>
          ))}
        </div>
      )}
      {end.map((tab) => (
        <div key={tab.id} className={CIRCLE_CLASS}>
          <button
            type="button"
            aria-current={tab.id === current ? 'page' : undefined}
            aria-label={tab.description ?? tab.label}
            title={tab.description ?? tab.label}
            onClick={() => onSelect(tab.id)}
            className={CIRCLE_TAB_CLASS}
          >
            <Icon tab={tab} />
          </button>
        </div>
      ))}
    </nav>
  );
}
