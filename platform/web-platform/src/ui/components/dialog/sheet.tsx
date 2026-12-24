import {
  GestureProvider,
  GestureZone,
  tension,
  useGesture,
  useSwipe,
} from '@kestack/use-gesture';
import type { SwipeRelease } from '@kestack/use-gesture/types';
import { type AnimationPlaybackControls, animate } from 'motion/react';
import { useEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { cn, SPRING } from '../../foundations/index.ts';
import { GRIP_CLASS, SHEET_CLASS } from './styles.ts';

const FLICK = 500;
const CLOSES_PAST = 0.35;
const RETURNING = -100;
const REVERSAL = 10;
const PROJECTION = 0.15;
const PULL = 24;

const LEAVE = SPRING;
const STAY = SPRING;

const reduced = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

export const closes = (from: number, at: SwipeRelease, height: number) =>
  (from + at.velocity * PROJECTION >= height * CLOSES_PAST ||
    at.velocity >= FLICK) &&
  at.velocity > RETURNING &&
  at.furthest - at.offset <= REVERSAL;

export type SheetBodyProps = {
  readonly className?: string | undefined;
  readonly children?: ReactNode;
  readonly backdrop: RefObject<HTMLElement | null>;
  readonly onSwipeAway: () => boolean;
};

export function SheetBody(props: SheetBodyProps) {
  return (
    <GestureProvider>
      <GestureZone
        trapped
        data-zone-gesture="auto"
        data-sheet=""
        className={cn(SHEET_CLASS, props.className)}
      >
        <Drag {...props} />
      </GestureZone>
    </GestureProvider>
  );
}

function Drag({ children, backdrop, onSwipeAway }: SheetBodyProps) {
  const grip = useRef<HTMLDivElement>(null);
  const latest = useRef(onSwipeAway);
  latest.current = onSwipeAway;
  const animation = useRef<AnimationPlaybackControls | undefined>(undefined);
  const base = useRef(0);
  const tracking = useRef(false);
  const moved = useRef(false);
  const y = useRef(0);

  const sheetOf = () =>
    grip.current?.closest<HTMLElement>('[data-sheet]') ?? null;
  const heightOf = () => sheetOf()?.offsetHeight || innerHeight;

  const place = (at: number) => {
    y.current = at;
    const sheet = sheetOf();
    if (sheet !== null) sheet.style.translate = at === 0 ? '' : `0 ${at}px`;
    backdrop.current?.style.setProperty(
      '--sheet-shown',
      `${1 - Math.min(Math.max(at / heightOf(), 0), 1)}`,
    );
  };

  const run = (to: number, velocity: number, spring: typeof LEAVE) => {
    animation.current?.stop();
    if (reduced()) return place(to);
    animation.current = animate(y.current, to, {
      ...spring,
      velocity,
      onUpdate: place,
      onComplete: () => {
        animation.current = undefined;
      },
    });
  };

  const stay = (velocity = 0) => run(0, velocity, STAY);

  const decide = (at?: SwipeRelease) => {
    if (!tracking.current) return;
    tracking.current = false;
    if (at === undefined || !closes(y.current, at, heightOf())) {
      return stay(at?.velocity ?? 0);
    }
    if (!latest.current()) return stay(at.velocity);
    run(heightOf(), at.velocity, LEAVE);
  };

  const swipe = useSwipe({
    direction: 'down',
    fingers: 1,
    commit: { velocity: FLICK },
    reversal: REVERSAL,
    onStart: () => {
      animation.current?.stop();
      base.current = y.current;
      tracking.current = true;
      backdrop.current?.setAttribute('data-held', '');
      moved.current = true;
    },
    onCommit: decide,
    onCancel: (_reason, at) => decide(at),
  });

  useGesture({
    onStart: () => {
      moved.current = false;
    },
    onEnd: (_pointers, end) => {
      if (moved.current) end.preventClick();
      moved.current = false;
    },
  });

  useEffect(
    () =>
      swipe.along.on('change', (along) => {
        if (!tracking.current) return;
        const at = base.current + along;
        place(at >= 0 ? at : tension(at, PULL));
      }),
    [swipe.along],
  );

  useEffect(() => () => animation.current?.stop(), []);

  return (
    <>
      <div
        ref={grip}
        aria-hidden="true"
        data-slot="dialog-grip"
        className={GRIP_CLASS}
      />
      {children}
    </>
  );
}
