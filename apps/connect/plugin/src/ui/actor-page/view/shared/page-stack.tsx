import {
  Children,
  isValidElement,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactElement,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { GestureZone, useBackSwipe } from '@kestack/use-gesture';
import {
  animate,
  motion,
  type MotionValue,
  useMotionValue,
  useTransform,
} from 'motion/react';
import { PageContext } from './page-context.js';
import { PageLayerContext } from './page-layer.js';

const COMES = { type: 'spring', visualDuration: 0.32, bounce: 0 } as const;

const LEAVES = { type: 'spring', visualDuration: 0.26, bounce: 0 } as const;

const OPENS = { duration: 0.25, ease: [0.16, 1, 0.3, 1] } as const;

const CLOSES = { duration: 0.16, ease: 'easeOut' } as const;

const AT_REST = { opacity: 1, scale: 1 };

const SMALLER = 0.97;

const ASIDE = -25;

const LARGE = '(min-width: 48rem)';

const matches = (query: string) => window.matchMedia?.(query).matches === true;

const isStill = () =>
  window.matchMedia === undefined ||
  matches('(prefers-reduced-motion: reduce)');

const watchLarge = (changed: () => void) => {
  const query = window.matchMedia?.(LARGE);
  query?.addEventListener('change', changed);
  return () => query?.removeEventListener('change', changed);
};

const useLarge = () =>
  useSyncExternalStore(
    watchLarge,
    () => matches(LARGE),
    () => false,
  );

const OVER =
  '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

const useEscape = (enabled: boolean, onEscape: () => void) => {
  const latest = useRef(onEscape);
  useLayoutEffect(() => {
    latest.current = onEscape;
  });
  useEffect(() => {
    if (!enabled) return;
    const pressed = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        !event.isComposing &&
        document.fullscreenElement == null &&
        document.querySelector(OVER) === null
      )
        latest.current();
    };
    window.addEventListener('keydown', pressed, true);
    return () => window.removeEventListener('keydown', pressed, true);
  }, [enabled]);
};

interface LayerProps {
  readonly large: boolean;
  readonly lowest: boolean;
  readonly covered: boolean;
  readonly leaving: boolean;
  readonly gone: MotionValue<number>;
  readonly onLeft: () => void;
  readonly children: ReactNode;
}

const PAGE =
  'absolute inset-0 shadow-[-12px_0_32px_-16px_rgb(0_0_0/0.25)] before:absolute before:inset-y-0 before:-left-px before:w-px before:bg-border';

const PANEL =
  'absolute inset-x-8 inset-y-6 mx-auto max-w-6xl overflow-hidden rounded-2xl border border-border shadow-xl [--safe-bottom:0px] [--safe-left:0px] [--safe-right:0px] [--safe-top:0px]';

const DIM =
  'absolute inset-0 backdrop-blur-[6px] bg-[linear-gradient(oklch(0_0_0/0.4),oklch(0_0_0/0.4))]';

function Layer({
  large,
  lowest,
  covered,
  leaving,
  gone,
  onLeft,
  children,
}: LayerProps) {
  const sheet = useRef<HTMLDivElement>(null);
  const came = useRef(false);
  const onBack = useRef(() => {});
  const opacity = useMotionValue(1);
  const scale = useMotionValue(1);
  const width = () => sheet.current?.clientWidth || innerWidth;
  const moving = useRef<ReadonlyArray<{ stop: () => void }>>([]);
  const stop = () => {
    for (const each of moving.current) each.stop();
    moving.current = [];
  };
  const { x } = useBackSwipe({
    enabled: !large && !covered && !leaving,
    width,
    onBack: () => onBack.current(),
    onTake: stop,
  });
  const aside = useTransform(gone, (at) => `${ASIDE * (1 - at)}%`);

  useLayoutEffect(() => {
    if (large) {
      gone.jump(1);
      return;
    }
    const follow = (at: number) =>
      gone.set(Math.min(Math.max(at / width(), 0), 1));
    follow(x.get());
    return x.on('change', follow);
  }, [large, x, gone]);

  const left = useRef(onLeft);
  useLayoutEffect(() => {
    left.current = onLeft;
  });

  useLayoutEffect(() => {
    const first = !came.current;
    came.current = true;
    const still = isStill();
    const fades = large || still;
    if (first && fades) {
      opacity.jump(0);
      if (!still) scale.jump(SMALLER);
    }
    if (first && !fades) x.jump(width());
    const how = leaving ? CLOSES : OPENS;
    const runs = fades
      ? [
          animate(opacity, leaving ? 0 : AT_REST.opacity, how),
          animate(scale, leaving && !still ? SMALLER : AT_REST.scale, how),
        ]
      : [animate(x, leaving ? width() : 0, leaving ? LEAVES : COMES)];
    moving.current = runs;
    let stopped = false;
    if (leaving)
      void Promise.all(runs).then(() => {
        if (!stopped) left.current();
      });
    return () => {
      stopped = true;
      for (const run of runs) run.stop();
    };
  }, [leaving, large, x, opacity, scale]);

  useEffect(() => {
    const before = document.activeElement;
    if (!sheet.current?.contains(before))
      sheet.current?.focus({ preventScroll: true });
    return () => {
      if (before instanceof HTMLElement && before.isConnected)
        before.focus({ preventScroll: true });
    };
  }, []);

  useEscape(!covered && !leaving, () => onBack.current());

  const layer = useMemo(() => ({ covered, inner: true, onBack }), [covered]);

  return (
    <>
      {large && lowest && (
        <motion.div
          aria-hidden
          style={{ opacity }}
          onClick={() => onBack.current()}
          className={DIM}
        />
      )}
      <motion.div
        ref={sheet}
        tabIndex={-1}
        inert={covered || leaving}
        style={{ x: covered && !large ? aside : x, opacity, scale }}
        className={`@container/page bg-background outline-none contain-layout ${large ? PANEL : PAGE}`}
      >
        <PageLayerContext value={layer}>{children}</PageLayerContext>
      </motion.div>
    </>
  );
}

const useLeaving = (pages: ReadonlyArray<ReactElement>) => {
  const before = useRef(pages);
  const [leaving, setLeaving] = useState<ReactElement | null>(null);
  const has = (key: string | null) => pages.some((page) => page.key === key);
  const top = before.current.at(-1);
  const dropped = top !== undefined && !has(top.key) ? top : null;
  if (dropped !== null && leaving?.key !== dropped.key) setLeaving(dropped);
  if (leaving !== null && has(leaving.key)) setLeaving(null);
  useLayoutEffect(() => {
    before.current = pages;
  });
  return { leaving, left: () => setLeaving(null) };
};

const FIRST = { inner: false, onBack: { current: () => {} } } as const;

export interface PageStackProps {
  readonly over?: ReactNode;
  readonly children: ReactNode;
}

export function PageStack({ over, children }: PageStackProps) {
  const { layers, slid, covered } = useContext(PageContext);
  const large = useLarge();
  const gone = useMotionValue(1);
  const [first, ...inner] = Children.toArray(children).filter(isValidElement);
  const { leaving, left } = useLeaving(inner);
  const shown = leaving === null ? inner : [...inner, leaving];
  const isCovered = inner.length > 0;

  useLayoutEffect(
    () => gone.on('change', (at) => slid.set(`${ASIDE * (1 - at)}%`)),
    [gone, slid],
  );
  useLayoutEffect(() => {
    covered(isCovered);
    return () => covered(false);
  }, [covered, isCovered]);

  const onLeft = () => {
    left();
    gone.jump(inner.length > 0 && !large ? 0 : 1);
  };
  const base = useMemo(() => ({ ...FIRST, covered: isCovered }), [isCovered]);
  return (
    <>
      <GestureZone className="relative h-full overflow-hidden">
        <PageLayerContext value={base}>{first}</PageLayerContext>
      </GestureZone>
      {layers !== null &&
        createPortal(
          shown.map((page, index) => (
            <GestureZone
              key={page.key}
              className={`absolute inset-0 isolate ${page === leaving ? 'pointer-events-none' : ''}`}
            >
              <Layer
                large={large}
                lowest={index === 0}
                covered={index < shown.length - 1}
                leaving={page === leaving}
                gone={gone}
                onLeft={onLeft}
              >
                {page}
              </Layer>
            </GestureZone>
          )),
          layers,
        )}
      {layers !== null &&
        createPortal(<div className="contents">{over}</div>, layers)}
    </>
  );
}
