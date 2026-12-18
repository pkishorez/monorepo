import { ChevronLeftIcon, XIcon } from 'lucide-react';
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
} from 'react';
import type { ReactNode } from 'react';
import { GestureZone, useBackSwipe } from '@kestack/use-gesture';
import {
  animate,
  motion,
  useMotionValue,
  useTransform,
  type AnimationPlaybackControls,
  type MotionValue,
} from 'motion/react';
import { Button } from '../../components/button/index.ts';
import { SELECTABLE, still, useLarge } from '../../components/shared/index.ts';
import { SPRING } from '../../foundations/index.ts';
import {
  BASE_CLASS,
  DIM_CLASS,
  SHEET,
  STACK_CLASS,
  ZONE_CLASS,
} from './styles.ts';
import type { StackWide } from './styles.ts';

const COMES = { ...SPRING, visualDuration: 0.25 };
const ASIDE = -25;

const OVERLAYS =
  '[role="dialog"]:not([data-slot="tray-drawer"]),[role="alertdialog"],[role="menu"],[role="listbox"]';

const Opened = createContext<{
  readonly back: () => void;
  readonly closes: boolean;
} | null>(null);

export type StackProps = {
  /** The screen opened from this one, or nothing: a `Page` with a `StackBack` in its header. */
  readonly over?: ReactNode;
  /** It was swiped off, or left with its `StackBack` or Esc: take `over` away. */
  readonly onBack: () => void;
  /** What `over` is from `md`: a whole `page`, the default, or a `panel` beside this one. */
  readonly wide?: StackWide;
  /** The screen at the bottom, which stays drawn and keeps its place under `over`. */
  readonly children: ReactNode;
};

/**
 * A screen, and the one opened from it.
 *
 * On a phone the opened one slides in from the right over the whole Stack, and
 * a swipe right, from anywhere on it, takes it back. From `md` it is at once a
 * whole page, or a panel at the right. Esc goes back at every width. Put a
 * Stack in an opened screen for one more level. It needs a `GestureProvider`
 * above it.
 */
export function Stack({ over, onBack, wide = 'page', children }: StackProps) {
  const isWide = useLarge();
  const shown = useRef(false);
  useEffect(() => {
    shown.current = true;
  }, []);
  const gone = useMotionValue(1);
  const aside = useTransform(gone, (at) => `${ASIDE * (1 - at)}%`);
  const dim = useTransform(gone, (at) => 1 - at);
  const open = over !== undefined && over !== null && over !== false;

  return (
    <div data-slot="stack" className={STACK_CLASS}>
      <motion.div
        inert={open && !(isWide && wide === 'panel')}
        style={{ x: aside }}
        className={BASE_CLASS}
      >
        {children}
        {open && (
          <motion.div
            aria-hidden
            style={{ opacity: dim }}
            className={DIM_CLASS}
          />
        )}
      </motion.div>
      {open && (
        <GestureZone
          style={isWide ? SELECTABLE : undefined}
          className={ZONE_CLASS}
        >
          <Sheet
            isWide={isWide}
            wide={wide}
            enters={shown.current}
            gone={gone}
            onBack={onBack}
          >
            {over}
          </Sheet>
        </GestureZone>
      )}
    </div>
  );
}

function Sheet({
  isWide,
  wide,
  enters,
  gone,
  onBack,
  children,
}: {
  readonly isWide: boolean;
  readonly wide: StackWide;
  readonly enters: boolean;
  readonly gone: MotionValue<number>;
  readonly onBack: () => void;
  readonly children: ReactNode;
}) {
  const sheet = useRef<HTMLDivElement>(null);
  const coming = useRef<AnimationPlaybackControls | undefined>(undefined);
  const width = () => sheet.current?.clientWidth || innerWidth;
  const swipe = useBackSwipe({
    enabled: !isWide,
    width,
    onBack,
    onTake: () => coming.current?.stop(),
  });
  const { x } = swipe;
  const isPanel = isWide && wide === 'panel';

  useLayoutEffect(() => {
    const follow = (at: number) =>
      gone.set(Math.min(Math.max(at / width(), 0), 1));
    const stop = x.on('change', follow);
    if (enters && !isWide && !still()) {
      x.jump(width());
      coming.current = animate(x, 0, COMES);
    }
    follow(x.get());
    return () => {
      stop();
      coming.current?.stop();
      gone.jump(1);
    };
  }, []);

  useEffect(() => {
    if (isPanel) return;
    const before = document.activeElement;
    if (!sheet.current?.contains(before))
      sheet.current?.focus({ preventScroll: true });
    return () => {
      const isFree =
        document.activeElement === null ||
        document.activeElement === document.body;
      if (isFree && before instanceof HTMLElement && before.isConnected)
        before.focus({ preventScroll: true });
    };
  }, [isPanel]);

  const back = isWide
    ? onBack
    : () => {
        coming.current?.stop();
        swipe.back();
      };
  const latest = useRef(back);
  useLayoutEffect(() => {
    latest.current = back;
  });

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (event.isComposing || document.querySelector(OVERLAYS) !== null)
        return;
      if (sheet.current?.querySelector('[data-slot=stack-over]')) return;
      event.preventDefault();
      latest.current();
    };
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, []);

  return (
    <motion.div
      ref={sheet}
      data-slot="stack-over"
      tabIndex={-1}
      style={{ x }}
      className={SHEET[wide]}
    >
      <Opened value={{ back, closes: isPanel }}>{children}</Opened>
    </motion.div>
  );
}

/** The button at the start of an opened screen's header: back, or a cross where the screen is a panel. */
export function StackBack({
  label = 'Back',
}: {
  /** Said for it: `Back to Fake Apps`. */
  readonly label?: string;
}) {
  const opened = useContext(Opened);
  if (opened === null)
    throw new Error('A StackBack goes in the `over` of a Stack.');
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={opened.closes ? 'Close' : label}
      onClick={opened.back}
    >
      {opened.closes ? <XIcon aria-hidden /> : <ChevronLeftIcon aria-hidden />}
    </Button>
  );
}
