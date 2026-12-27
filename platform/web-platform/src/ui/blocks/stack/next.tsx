import {
  useContext,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
} from 'react';
import type { ReactNode } from 'react';
import { GestureZone, useBackSwipe } from '@kestack/use-gesture';
import {
  animate,
  motion,
  useTransform,
  type AnimationPlaybackControls,
} from 'motion/react';
import {
  isFilled,
  IsOpen,
  Opened,
  SELECTABLE,
  still,
  useEscape,
} from '../../components/shared/index.ts';
import { SPRING } from '../../foundations/index.ts';
import {
  CORNER,
  EDGE_CLASS,
  GRIP_CLASS,
  LAYER_CLASS,
  PEEK,
  SHEET,
  ZONE_CLASS,
} from './styles.ts';
import { useWithin } from './within.ts';

const COMES = { ...SPRING, visualDuration: 0.25 };

export type StackNextProps = {
  /**
   * Whether the next screen is open: true by default.
   *
   * False keeps it as it is, its scroll and all it holds. On a phone a sliver
   * of it rests at the right edge, and a swipe left brings it back.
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

/** The screen opened from a Stack's `StackScreen`, or nothing. */
export function StackNext({
  open = true,
  onOpenChange,
  children,
}: StackNextProps) {
  const { isWide, setNext } = useWithin('StackNext');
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
  return (
    <GestureZone style={isWide ? SELECTABLE : undefined} className={ZONE_CLASS}>
      <Sheet
        isOpen={isOpen}
        enters={isShown.current}
        onOpenChange={onOpenChange}
      >
        {children}
      </Sheet>
    </GestureZone>
  );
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
  const rest = () => width() - (isWide ? 0 : PEEK);
  const close = () => onOpenChange(false);
  const swipe = useBackSwipe({
    enabled: !isWide && isOpen,
    width,
    onBack: close,
    onTake: () => coming.current?.stop(),
  });
  const { x } = swipe;
  const isPanel = isWide && wide === 'panel';
  const visibility = useTransform(() =>
    isWide && gone.get() >= 1 && !isOpen ? 'hidden' : 'inherit',
  );
  const corner = useTransform(gone, [0, 0.05], [0, CORNER]);
  const edge = useTransform(gone, [0.75, 1], [0, 1]);

  useLayoutEffect(() => {
    const follow = (at: number) =>
      gone.set(Math.min(Math.max(at / rest(), 0), 1));
    const stop = x.on('change', follow);
    return () => {
      stop();
      coming.current?.stop();
      gone.jump(1);
    };
  }, [x, gone, isWide]);

  useLayoutEffect(() => {
    const isMoving = travels.current && !isWide && !still();
    travels.current = true;
    const isComing = isDrawnIn.current;
    isDrawnIn.current = false;
    if (isOpen && isComing) return;
    const away = rest();
    if (isMoving) {
      if (isOpen && x.get() === 0) x.jump(width());
      coming.current = isOpen
        ? animate(x, 0, COMES)
        : animate(x, away, { ...SPRING, onComplete: () => x.jump(away) });
      return;
    }
    x.jump(isOpen ? 0 : away);
    gone.jump(isOpen ? 0 : 1);
  }, [isOpen, isWide, x, gone]);

  useLayoutEffect(() => {
    const element = sheet.current;
    if (isWide || isOpen || element === null) return;
    if (typeof ResizeObserver === 'undefined') return;
    let was = width();
    const observer = new ResizeObserver(() => {
      if (width() === was) return;
      was = width();
      coming.current?.stop();
      x.jump(rest());
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [isOpen, isWide, x]);

  useImperativeHandle(handle, () => ({
    drawIn: (by) => {
      if (!isOpen) x.set(Math.max(rest() - by, 0));
    },
    comeIn: ({ from, velocity }) => {
      isDrawnIn.current = true;
      x.jump(still() ? 0 : Math.max(rest() - from, 0));
      if (!still())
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
      style={{
        x,
        visibility,
        borderTopLeftRadius: corner,
        borderBottomLeftRadius: corner,
      }}
      className={SHEET[isOpen ? wide : 'page']}
    >
      <IsOpen value={isAroundOpen && isOpen}>
        <Opened value={{ back, closes: isPanel }}>
          <div className={LAYER_CLASS}>{children}</div>
        </Opened>
      </IsOpen>
      <motion.div aria-hidden style={{ opacity: edge }} className={EDGE_CLASS}>
        <span className={GRIP_CLASS} />
      </motion.div>
    </motion.div>
  );
}
