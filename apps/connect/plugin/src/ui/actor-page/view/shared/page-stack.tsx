import {
  Children,
  isValidElement,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import { GestureZone, useBackSwipe } from '@kestack/use-gesture';
import {
  type AnimationPlaybackControls,
  animate,
  motion,
  type MotionValue,
  useMotionValue,
  useTransform,
} from 'motion/react';
import { PageLayerContext } from './page-layer.js';

const COMES = { type: 'spring', visualDuration: 0.32, bounce: 0 } as const;

const matches = (query: string) => window.matchMedia?.(query).matches === true;

const slides = () =>
  matches('(pointer: coarse)') && !matches('(prefers-reduced-motion: reduce)');

interface LayerProps {
  readonly covered: boolean;
  readonly first: boolean;
  readonly gone: MotionValue<number>;
  readonly children: ReactNode;
}

function Sheet({ covered, first, gone, children }: LayerProps) {
  const sheet = useRef<HTMLDivElement>(null);
  const coming = useRef<AnimationPlaybackControls | undefined>(undefined);
  const onBack = useRef(() => {});
  const width = () => sheet.current?.clientWidth ?? innerWidth;
  const swipe = useBackSwipe({
    enabled: !first && !covered,
    width,
    onBack: () => onBack.current(),
    onTake: () => coming.current?.stop(),
  });
  const { x } = swipe;
  const under = useTransform(gone, (at) => `${-25 * (1 - at)}%`);

  useLayoutEffect(() => {
    if (first) return;
    const off = x.on('change', (at) =>
      gone.set(Math.min(Math.max(at / width(), 0), 1)),
    );
    if (slides()) {
      x.jump(width());
      coming.current = animate(x, 0, COMES);
    }
    return () => {
      off();
      coming.current?.stop();
      gone.set(0);
    };
  }, [first, x, gone]);

  const leave = useRef(swipe.back);
  leave.current = swipe.back;
  const layer = useMemo(
    () => ({
      covered,
      gone,
      onBack,
      back: () => {
        coming.current?.stop();
        if (slides()) leave.current();
        else onBack.current();
      },
    }),
    [covered, gone],
  );

  return (
    <motion.div
      ref={sheet}
      inert={covered}
      style={{ x: covered ? under : x }}
      className="absolute inset-0 bg-background shadow-[-12px_0_32px_-16px_rgb(0_0_0/0.25)] before:absolute before:inset-y-0 before:-left-px before:w-px before:bg-border"
    >
      <PageLayerContext value={layer}>{children}</PageLayerContext>
    </motion.div>
  );
}

export function PageStack({ children }: { readonly children: ReactNode }) {
  const gone = useMotionValue(0);
  const pages = Children.toArray(children).filter(isValidElement);
  return (
    <div className="relative h-full overflow-hidden">
      {pages.map((page, index) => (
        <GestureZone key={page.key} className="absolute inset-0 isolate">
          <Sheet
            covered={index < pages.length - 1}
            first={index === 0}
            gone={gone}
          >
            {page}
          </Sheet>
        </GestureZone>
      ))}
    </div>
  );
}
