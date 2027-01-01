import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import {
  GestureProvider,
  GestureZone,
  useBackSwipe,
} from '@kestack/use-gesture';
import { animate, motion } from 'motion/react';
import type { AnimationPlaybackControls } from 'motion/react';
import {
  feedback,
  isMotionReduced,
  SPRING,
  useReduceMotion,
  useLarge,
} from '@kestack/web-platform/ui/foundations';

export interface Page {
  readonly onBack: () => void;
  readonly draw: (back: () => void) => ReactNode;
}

const COMES = { ...SPRING, visualDuration: 0.25 };

function Over({ onBack, draw }: Page) {
  const isPhone = !useLarge();
  const sheet = useRef<HTMLDivElement>(null);
  const coming = useRef<AnimationPlaybackControls | undefined>(undefined);
  const enters = useRef(isPhone);
  const width = () => sheet.current?.clientWidth || innerWidth;
  const { x, back } = useBackSwipe({
    width,
    onBack,
    onTake: () => coming.current?.stop(),
    onPass: () => feedback('pass'),
  });
  useLayoutEffect(() => {
    if (!enters.current || isMotionReduced()) return;
    x.jump(width());
    coming.current = animate(x, 0, COMES);
    return () => coming.current?.stop();
  }, [x]);
  const leave = () => {
    coming.current?.stop();
    back();
  };
  return (
    <motion.div
      ref={sheet}
      style={{ x }}
      className="absolute inset-0 flex min-h-0 flex-col bg-popover shadow-[-12px_0_32px_-16px_rgb(0_0_0/0.25)]"
    >
      {draw(isPhone ? leave : onBack)}
    </motion.div>
  );
}

export function Pages({
  first,
  page,
}: {
  readonly first: ReactNode;
  readonly page: Page | null;
}) {
  const isLarge = useLarge();
  const root = useRef<HTMLDivElement>(null);
  const isOver = page !== null;
  const was = useRef(isOver);
  useLayoutEffect(() => {
    if (was.current === isOver) return;
    was.current = isOver;
    const { activeElement } = document;
    if (
      activeElement === document.body ||
      root.current?.contains(activeElement)
    )
      root.current?.focus({ preventScroll: true });
  }, [isOver]);
  return (
    <GestureProvider reducedMotion={useReduceMotion()}>
      <GestureZone
        ref={root}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || event.defaultPrevented || !page) return;
          event.preventDefault();
          page.onBack();
        }}
        style={isLarge ? { userSelect: 'text' } : undefined}
        className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[inherit] outline-none"
      >
        <div inert={isOver} className="flex min-h-0 flex-1 flex-col">
          {first}
        </div>
        {page !== null && <Over {...page} />}
      </GestureZone>
    </GestureProvider>
  );
}
