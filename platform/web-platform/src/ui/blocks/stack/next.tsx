import {
  useContext,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
} from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { GestureZone, useBackSwipe } from '@kestack/use-gesture';
import {
  animate,
  motion,
  useTransform,
  type AnimationPlaybackControls,
} from 'motion/react';
import {
  Beside,
  isFilled,
  IsOpen,
  Opened,
  SELECTABLE,
  useEscape,
} from '../../components/shared/index.ts';
import { feedback, SPRING, isMotionReduced } from '../../foundations/index.ts';
import { DIM_CLASS, SHEET, ZONE_CLASS } from './styles.ts';
import { useWithin } from './within.ts';

const COMES = { ...SPRING, visualDuration: 0.25 };

export type StackNextProps = {
  /**
   * Whether the next screen is open: true by default.
   *
   * False keeps it as it is, out of sight: its scroll and all it holds. On a
   * phone a swipe left then brings it back.
   */
  readonly open?: boolean;
  /**
   * It was closed, or brought back.
   *
   * A swipe right, its `StackBack` and Esc close it. A swipe left brings it
   * back. Without `open`, take the screen away when it closes.
   */
  readonly onOpenChange: (open: boolean) => void;
  /** The screen, with a `StackBack` in its header, or nothing. */
  readonly children?: ReactNode;
};

/** The screen opened from a Stack's `StackScreen`, or nothing: beside the `StackScreen`, or anywhere inside it. */
export function StackNext({
  open = true,
  onOpenChange,
  children,
}: StackNextProps) {
  const { isWide, over, gone, setNext } = useWithin('StackNext');
  const dim = useTransform(gone, (at) => 1 - at);
  const isThere = isFilled(children);
  const isOpen = isThere && open;
  const isShown = useRef(false);
  useEffect(() => {
    isShown.current = true;
  }, []);
  useLayoutEffect(() => {
    if (!isThere) return;
    setNext(isOpen ? 'open' : 'kept');
    return () => setNext('none');
  }, [isThere, isOpen, setNext]);

  if (!isThere) return null;
  const screen = (
    <>
      <motion.div aria-hidden style={{ opacity: dim }} className={DIM_CLASS} />
      <GestureZone
        style={isWide ? SELECTABLE : undefined}
        className={ZONE_CLASS}
      >
        <Sheet
          isOpen={isOpen}
          enters={isShown.current}
          onOpenChange={onOpenChange}
        >
          {children}
        </Sheet>
      </GestureZone>
    </>
  );
  return over === null ? <Beside>{screen}</Beside> : createPortal(screen, over);
}

function Sheet({
  isOpen,
  enters,
  onOpenChange,
  children,
}: {
  readonly isOpen: boolean;
  readonly enters: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly children: ReactNode;
}) {
  const {
    isWide,
    wide,
    gone,
    sheet: handle,
    returnsTo,
  } = useWithin('StackNext');
  const isAroundOpen = useContext(IsOpen);
  const sheet = useRef<HTMLDivElement>(null);
  const coming = useRef<AnimationPlaybackControls | undefined>(undefined);
  const travels = useRef(enters);
  const isDrawnIn = useRef(false);
  const width = () => sheet.current?.clientWidth || innerWidth;
  const close = () => onOpenChange(false);
  const swipe = useBackSwipe({
    enabled: !isWide && isOpen,
    width,
    onBack: close,
    onTake: () => coming.current?.stop(),
    onPass: () => feedback('pass'),
  });
  const { x } = swipe;
  const isPanel = isWide && wide === 'panel';
  const visibility = useTransform(() =>
    gone.get() >= 1 && !isOpen ? 'hidden' : 'inherit',
  );

  useLayoutEffect(() => {
    const follow = (at: number) =>
      gone.set(Math.min(Math.max(at / width(), 0), 1));
    const stop = x.on('change', follow);
    return () => {
      stop();
      coming.current?.stop();
      gone.jump(1);
    };
  }, [x, gone]);

  useLayoutEffect(() => {
    const isMoving = travels.current && !isWide && !isMotionReduced();
    travels.current = true;
    const isComing = isDrawnIn.current;
    isDrawnIn.current = false;
    if (isOpen && isComing) return;
    const away = width();
    if (gone.get() >= 1) x.jump(away);
    if (isMoving) {
      coming.current = isOpen
        ? animate(x, 0, COMES)
        : animate(x, away, { ...SPRING, onComplete: () => x.jump(away) });
      return;
    }
    x.jump(isOpen ? 0 : away);
    gone.jump(isOpen ? 0 : 1);
  }, [isOpen, isWide, x, gone]);

  useImperativeHandle(handle, () => ({
    drawIn: (by) => {
      if (!isOpen) x.set(width() - by);
    },
    comeIn: ({ from, velocity }) => {
      isDrawnIn.current = true;
      x.jump(isMotionReduced() ? 0 : width() - from);
      if (!isMotionReduced())
        coming.current = animate(x, 0, { ...COMES, velocity: -velocity });
      onOpenChange(true);
    },
  }));

  useEffect(() => {
    if (isPanel || !isOpen) return;
    const before = document.activeElement;
    if (sheet.current?.contains(before)) return;
    returnsTo.current = before;
    sheet.current?.focus({ preventScroll: true });
  }, [isPanel, isOpen, returnsTo]);

  const back = isWide
    ? close
    : () => {
        coming.current?.stop();
        swipe.back();
      };
  useEscape(sheet, back);

  return (
    <motion.div
      ref={sheet}
      data-slot="stack-over"
      inert={!isOpen}
      tabIndex={-1}
      style={{ x, visibility }}
      className={SHEET[isOpen ? wide : 'page']}
    >
      <IsOpen value={isAroundOpen && isOpen}>
        <Opened value={{ back, closes: isPanel }}>{children}</Opened>
      </IsOpen>
    </motion.div>
  );
}
