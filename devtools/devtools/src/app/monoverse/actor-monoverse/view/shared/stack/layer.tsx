import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useBackSwipe } from '@kestack/use-gesture';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  animate,
  motion,
  useMotionValue,
  useTransform,
  type MotionValue,
} from 'motion/react';

import { isStill, useWide } from './media.js';
import { escapes, useFocusOf } from './focus.js';

const COMES = { type: 'spring', visualDuration: 0.22, bounce: 0 } as const;

const LEAVES = { type: 'spring', visualDuration: 0.18, bounce: 0 } as const;

const FADES = { duration: 0.12, ease: 'easeOut' } as const;

const ASIDE = -25;

export const asideOf = (gone: MotionValue<number>, wide: boolean) =>
  wide ? '0%' : `${ASIDE * (1 - gone.get())}%`;

const SLIDES =
  'shadow-[-12px_0_32px_-16px_rgb(0_0_0/0.35)] before:absolute before:inset-y-0 before:-left-px before:w-px before:bg-border';

export function Layer({
  arrives,
  covered,
  leaving,
  swipes,
  gone,
  above,
  onBack,
  onLeft,
  children,
}: {
  readonly arrives: boolean;
  readonly covered: boolean;
  readonly leaving: boolean;
  readonly swipes: boolean;
  readonly gone: MotionValue<number>;
  readonly above: MotionValue<number>;
  readonly onBack: () => void;
  readonly onLeft: () => void;
  readonly children: ReactNode;
}) {
  const wide = useWide();
  const sheet = useRef<HTMLDivElement>(null);
  const came = useRef(!arrives);
  const opacity = useMotionValue(1);
  const width = () => sheet.current?.clientWidth || innerWidth;
  const running = useRef<{ readonly stop: () => void } | null>(null);
  const stop = () => running.current?.stop();

  const { x } = useBackSwipe({
    enabled: swipes && !wide && !covered && !leaving,
    width,
    springOff: false,
    onBack: ({ velocity }) => {
      if (!isStill())
        running.current = animate(x, width(), { ...LEAVES, velocity });
      onBack();
    },
    onTake: stop,
  });
  const place = useTransform(() =>
    x.get() === 0 ? asideOf(above, wide) : `${x.get()}px`,
  );

  useLayoutEffect(() => {
    const follow = (at: number) =>
      gone.set(Math.min(Math.max(at / width(), 0), 1));
    follow(x.get());
    return x.on('change', follow);
  }, [x, gone]);

  const left = useRef(onLeft);
  useLayoutEffect(() => {
    left.current = onLeft;
  });

  useLayoutEffect(() => {
    stop();
    const first = !came.current;
    came.current = true;
    if (isStill()) {
      x.jump(0);
      if (leaving) left.current();
      return;
    }
    if (first && wide) opacity.jump(0);
    if (first && !wide) x.jump(width());
    const run = wide
      ? animate(opacity, leaving ? 0 : 1, FADES)
      : animate(x, leaving ? width() : 0, leaving ? LEAVES : COMES);
    running.current = run;
    let stopped = false;
    if (leaving)
      void run.then(() => {
        if (!stopped) left.current();
      });
    return () => {
      stopped = true;
      run.stop();
    };
  }, [leaving, wide, x, opacity]);

  useFocusOf(sheet, leaving);

  return (
    <motion.div
      ref={sheet}
      tabIndex={-1}
      inert={covered || leaving}
      onKeyDown={covered ? undefined : escapes(onBack)}
      style={{ x: place, opacity }}
      className={cn(
        'absolute inset-0 bg-background outline-none contain-layout',
        !wide && SLIDES,
      )}
    >
      {children}
    </motion.div>
  );
}
