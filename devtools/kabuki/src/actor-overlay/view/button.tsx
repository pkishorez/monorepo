import { CheckIcon, CircleAlertIcon, ListVideoIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { OverlayShape } from '../shape.ts';
import { besideAt, BUTTON, placeWithin } from '../shared/index.ts';
import type { Place } from '../shared/index.ts';

type Mark = InstanceOf<typeof OverlayShape>['model']['mark'];

export const ROOM_CLASS =
  'pointer-events-none absolute top-[max(0.5rem,var(--safe-top,env(safe-area-inset-top)))] right-2 bottom-[max(0.5rem,var(--safe-bottom,env(safe-area-inset-bottom)))] left-2';

const STARTS = 6;

const said = (mark: Mark): string => {
  switch (mark._tag) {
    case 'Nothing':
      return '';
    case 'Playing':
      return `, step ${mark.at + 1} of ${mark.total}`;
    case 'Ended':
      return mark.isOk ? ', it passed' : ', it failed';
  }
};

function Icon({ mark }: { readonly mark: Mark }) {
  if (mark._tag !== 'Ended')
    return <ListVideoIcon aria-hidden className="size-4" />;
  return mark.isOk ? (
    <CheckIcon aria-hidden className="size-5" />
  ) : (
    <CircleAlertIcon aria-hidden className="size-5 text-destructive" />
  );
}

interface Held {
  readonly x: number;
  readonly y: number;
  readonly left: number;
  readonly top: number;
}

export function FloatingButton({
  mark,
  isSmall,
  beside,
  place,
  shortcut,
  onPress,
  onMove,
}: {
  readonly mark: Mark;
  readonly isSmall: boolean;
  readonly beside: (at: Place) => ReactNode;
  readonly place: Place;
  readonly shortcut: string;
  readonly onPress: () => void;
  readonly onMove: (to: Place) => void;
}) {
  const held = useRef<Held | null>(null);
  const wasDragged = useRef(false);
  const [moving, setMoving] = useState<Place | null>(null);
  const placeAt = (event: PointerEvent<HTMLElement>): Place | null => {
    const from = held.current;
    const room = event.currentTarget.parentElement?.getBoundingClientRect();
    if (from === null || room === undefined) return null;
    const x = event.clientX - from.x;
    const y = event.clientY - from.y;
    return !wasDragged.current && Math.hypot(x, y) < STARTS
      ? null
      : placeWithin(from.left + x - room.left, from.top + y - room.top, room);
  };
  const at = moving ?? place;
  const { x, y } = at;
  return (
    <div className={ROOM_CLASS}>
      <div
        data-slot="beside-button"
        className="absolute flex w-88 max-w-full flex-col"
        style={besideAt(at)}
      >
        {beside(at)}
      </div>
      <button
        type="button"
        aria-label={`${isSmall ? 'Hide' : 'Show'} the ${mark._tag === 'Nothing' ? 'flows' : 'player'}${said(mark)}`}
        title={`Flows (${shortcut})`}
        data-slot="devtools-button"
        style={{
          width: BUTTON,
          height: BUTTON,
          left: `calc(${x} * (100% - ${BUTTON}px))`,
          top: `calc(${y} * (100% - ${BUTTON}px))`,
        }}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          const { left, top } = event.currentTarget.getBoundingClientRect();
          wasDragged.current = false;
          held.current = { x: event.clientX, y: event.clientY, left, top };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const to = placeAt(event);
          if (to === null) return;
          wasDragged.current = true;
          setMoving(to);
        }}
        onPointerUp={(event) => {
          const to = placeAt(event);
          if (to !== null) onMove(to);
        }}
        onLostPointerCapture={() => {
          held.current = null;
          setMoving(null);
        }}
        onClick={({ detail }) => {
          if (detail === 0 || !wasDragged.current) onPress();
        }}
        className="pointer-events-auto absolute grid touch-none place-items-center rounded-full border border-border bg-popover text-foreground shadow-popup select-none focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Icon mark={mark} />
        {mark._tag === 'Playing' && (
          <svg
            aria-hidden
            viewBox="0 0 48 48"
            className="absolute -inset-px size-[calc(100%+2px)] -rotate-90"
          >
            <circle
              cx="24"
              cy="24"
              r="22.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              className="opacity-12"
            />
            <circle
              cx="24"
              cy="24"
              r="22.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              pathLength={1}
              style={{ strokeDasharray: `${mark.done} 2` }}
              className="transition-[stroke-dasharray] duration-200 ease-out motion-reduce:transition-none"
            />
          </svg>
        )}
      </button>
    </div>
  );
}
