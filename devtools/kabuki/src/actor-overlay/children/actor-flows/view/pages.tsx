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
  cn,
  feedback,
  isMotionReduced,
  SPRING,
  useReduceMotion,
  useLarge,
} from '@kestack/web-platform/ui/foundations';

export interface Page {
  readonly id: string;
  readonly slidesIn: boolean;
  readonly swipesBack: boolean;
  readonly isSeeThrough: boolean;
  readonly onBack: () => void;
  readonly draw: (back: () => void) => ReactNode;
}

const COMES = { ...SPRING, visualDuration: 0.25 };

const place = (isTop: boolean, isHidden: boolean) =>
  cn(
    'flex min-h-0 flex-col',
    isHidden && 'invisible',
    isTop ? 'relative flex-1' : 'absolute inset-0',
  );

function Over({
  page: { slidesIn, swipesBack, isSeeThrough, onBack, draw },
  isTop,
  isHidden,
}: {
  readonly page: Page;
  readonly isTop: boolean;
  readonly isHidden: boolean;
}) {
  const isPhone = !useLarge();
  const sheet = useRef<HTMLDivElement>(null);
  const coming = useRef<AnimationPlaybackControls | undefined>(undefined);
  const enters = useRef(slidesIn && isPhone);
  const width = () => sheet.current?.clientWidth || innerWidth;
  const { x, back } = useBackSwipe({
    enabled: isTop && swipesBack,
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
      inert={!isTop}
      style={{ x }}
      className={cn(
        place(isTop, isHidden),
        !isSeeThrough &&
          'bg-popover shadow-[-12px_0_32px_-16px_rgb(0_0_0/0.25)]',
      )}
    >
      {draw(isPhone && swipesBack ? leave : onBack)}
    </motion.div>
  );
}

export function Pages({
  first,
  pages,
}: {
  readonly first: ReactNode;
  readonly pages: ReadonlyArray<Page>;
}) {
  const isLarge = useLarge();
  const top = pages.at(-1);
  const isUnseen = top?.isSeeThrough === true;
  const root = useRef<HTMLDivElement>(null);
  const count = useRef(pages.length);
  useLayoutEffect(() => {
    if (count.current === pages.length) return;
    count.current = pages.length;
    const { activeElement } = document;
    if (
      activeElement === document.body ||
      root.current?.contains(activeElement)
    )
      root.current?.focus({ preventScroll: true });
  }, [pages.length]);
  return (
    <GestureProvider reducedMotion={useReduceMotion()}>
      <GestureZone
        ref={root}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || event.defaultPrevented || !top) return;
          event.preventDefault();
          top.onBack();
        }}
        style={isLarge ? { userSelect: 'text' } : undefined}
        className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[inherit] outline-none"
      >
        <div
          inert={pages.length > 0}
          className={cn(place(pages.length === 0, isUnseen), 'bg-popover')}
        >
          {first}
        </div>
        {pages.map((page, index) => (
          <Over
            key={page.id}
            page={page}
            isTop={index === pages.length - 1}
            isHidden={isUnseen && index < pages.length - 1}
          />
        ))}
      </GestureZone>
    </GestureProvider>
  );
}
