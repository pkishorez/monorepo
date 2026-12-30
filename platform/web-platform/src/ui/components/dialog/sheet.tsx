import {
  GestureProvider,
  GestureZone,
  tension,
  useGesture,
  useSwipe,
} from '@kestack/use-gesture';
import { type AnimationPlaybackControls, animate } from 'motion/react';
import { useEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { cn, feedback, SPRING } from '../../foundations/index.ts';
import { GRIP_CLASS, SHEET_CLASS } from './styles.ts';

const PULL = 24;

const LEAVE = SPRING;
const STAY = SPRING;

const reduced = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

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

  const letGo = (closes: boolean, velocity = 0) => {
    if (!tracking.current) return;
    tracking.current = false;
    if (closes && latest.current()) run(heightOf(), velocity, LEAVE);
    else stay(velocity);
  };

  const swipe = useSwipe({
    direction: 'down',
    fingers: 1,
    travel: () => ({ span: heightOf(), from: base.current }),
    onPass: () => feedback('pass'),
    onStart: () => {
      animation.current?.stop();
      base.current = y.current;
      tracking.current = true;
      backdrop.current?.setAttribute('data-held', '');
      moved.current = true;
    },
    onCommit: (at) => letGo(true, at.velocity),
    onCancel: (_reason, at) => letGo(false, at?.velocity),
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
