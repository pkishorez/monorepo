import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import {
  animate,
  motion,
  type MotionValue,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react';
import { GestureZone, useBackSwipe } from '@kestack/use-gesture';

const COMES = { type: 'spring', visualDuration: 0.3, bounce: 0 } as const;

const ASIDE = -24;

export interface Screen {
  readonly key: string;
  readonly node: ReactNode;
}

function Top({
  screen,
  canGoBack,
  fresh,
  gone,
  backRef,
  onBack,
}: {
  readonly screen: Screen;
  readonly canGoBack: boolean;
  readonly fresh: boolean;
  readonly gone: MotionValue<number>;
  readonly backRef: { current: () => void };
  readonly onBack: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const still = useReducedMotion() === true;
  const width = () => box.current?.clientWidth || innerWidth;
  const swipe = useBackSwipe({
    enabled: canGoBack,
    width,
    onBack: () => onBack(),
  });
  const { x, back } = swipe;
  backRef.current = back;

  useLayoutEffect(() => {
    const follow = (at: number) =>
      gone.set(Math.min(Math.max(at / width(), 0), 1));
    follow(x.get());
    return x.on('change', follow);
  }, [x, gone]);

  useLayoutEffect(() => {
    if (!fresh || still) return;
    x.jump(width());
    const run = animate(x, 0, COMES);
    return () => run.stop();
  }, [fresh, still, x]);

  return (
    <motion.div
      ref={box}
      style={{ x }}
      className="absolute inset-0 flex flex-col bg-popover shadow-[-12px_0_32px_-16px_rgb(0_0_0/0.25)]"
    >
      {screen.node}
    </motion.div>
  );
}

function Below({
  screen,
  gone,
}: {
  readonly screen: Screen;
  readonly gone: MotionValue<number>;
}) {
  const x = useTransform(gone, (at) => `${ASIDE * (1 - at)}%`);
  return (
    <motion.div
      aria-hidden
      inert
      style={{ x }}
      className="absolute inset-0 flex flex-col"
    >
      {screen.node}
    </motion.div>
  );
}

export function Stack({
  screens,
  backRef,
  onBack,
}: {
  readonly screens: ReadonlyArray<Screen>;
  readonly backRef: { current: () => void };
  readonly onBack: () => void;
}) {
  const gone = useMotionValue(0);
  const deepest = useRef(screens.length);
  const fresh = screens.length > deepest.current;
  useLayoutEffect(() => {
    deepest.current = screens.length;
  });
  const top = screens.at(-1);
  const below = screens.at(-2);
  if (top === undefined) return null;
  return (
    <div className="relative min-h-0 flex-1 overflow-hidden">
      {below !== undefined && (
        <Below key={below.key} screen={below} gone={gone} />
      )}
      <GestureZone
        key={top.key}
        data-zone-gesture="auto"
        className="absolute inset-0"
      >
        <Top
          screen={top}
          canGoBack={below !== undefined}
          fresh={fresh}
          gone={gone}
          backRef={backRef}
          onBack={onBack}
        />
      </GestureZone>
    </div>
  );
}
