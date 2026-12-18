import { GestureProvider, GestureZone } from '@kestack/use-gesture';
import { XIcon } from 'lucide-react';
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  usePresence,
  useTransform,
} from 'motion/react';
import { type ReactNode, use, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { SPRING } from '../../foundations/index.ts';
import { Button } from '../button/index.ts';
import {
  CLOSES,
  nearly,
  OPENS,
  SHEET_GRIP,
  still,
  useLarge,
  SELECTABLE,
} from '../shared/index.ts';
import { type Drag, SwipeUpDown } from './drag.tsx';
import { UnderContext } from './over.ts';
import { FLICK } from './stops.ts';
import {
  DRAWER_CLASS,
  DRAWER_COLUMN_CLASS,
  DRAWER_DIM_CLASS,
  DRAWER_PHONE_CLASS,
  HEAD_CLASS,
  ZONE_CLASS,
} from './styles.ts';

const CLOSES_PAST = 0.35;

const PROJECTION = 0.15;

const AWAY = 10_000;

export type TrayDrawerProps = {
  /** What it is about, at its top left; also its name for screen readers. */
  readonly title: string;
  /** Beside the title, such as a state. */
  readonly note?: ReactNode;
  readonly open: boolean;
  /** Its ×, a swipe down or Escape asked to close it. */
  readonly onClose: () => void;
  /** Under the title: a `TrayScroll`. */
  readonly children?: ReactNode;
};

/**
 * A drawer over a Tray, for one thing in it.
 *
 * It covers the Tray and nothing else, so the page stays in sight and in
 * use. Closed, the Tray is where it was. In a panel that is no Tray it
 * covers the nearest positioned box.
 */
export function TrayDrawer({ open, ...props }: TrayDrawerProps) {
  const under = use(UnderContext);
  const cover = under?.cover;
  useLayoutEffect(() => {
    if (!open || cover === undefined) return;
    cover(true);
    return () => cover(false);
  }, [open, cover]);
  const drawn = (
    <AnimatePresence>{open && <Sheet {...props} />}</AnimatePresence>
  );
  if (under === null) return drawn;
  return under.slot === null ? null : createPortal(drawn, under.slot);
}

function Sheet({
  title,
  note,
  onClose,
  children,
}: Omit<TrayDrawerProps, 'open'>) {
  const under = use(UnderContext);
  const large = useLarge();
  const sheet = useRef<HTMLDivElement>(null);
  const at = useMotionValue(AWAY);
  const thrown = useRef<number | null>(null);
  const [present, remove] = usePresence();

  const far = () => {
    const box = sheet.current;
    if (box === null) return 0;
    return large
      ? box.offsetWidth
      : Math.max(box.offsetHeight - (under?.hidden() ?? 0), 0);
  };

  const shown = useTransform(() =>
    at.get() === 0 ? 1 : 1 - Math.min(at.get() / Math.max(far(), 1), 1),
  );

  useLayoutEffect(() => {
    at.jump(far());
  }, []);

  useEffect(() => sheet.current?.focus({ preventScroll: true }), []);

  useEffect(() => {
    const to = present ? 0 : far();
    if (still()) {
      at.jump(to);
      if (!present) remove();
      return;
    }
    const velocity = thrown.current;
    const left = present ? undefined : nearly(at, to, remove);
    const moving = animate(
      at,
      to,
      present ? OPENS : velocity === null ? CLOSES : { ...SPRING, velocity },
    );
    return () => {
      left?.();
      moving.stop();
    };
  }, [present]);

  const drag: Drag = {
    start: () => at.stop(),
    follow: (down) => at.set(Math.max(down, 0)),
    release: (velocity) => {
      if (velocity <= -FLICK) under?.grow();
      if (
        velocity >= FLICK ||
        at.get() + velocity * PROJECTION > far() * CLOSES_PAST
      ) {
        thrown.current = velocity;
        return onClose();
      }
      animate(at, 0, { ...SPRING, velocity });
    },
  };

  return (
    <>
      <motion.div
        aria-hidden="true"
        style={{ opacity: shown }}
        className={DRAWER_DIM_CLASS}
        onClick={onClose}
      />
      <motion.div
        ref={sheet}
        role="dialog"
        aria-label={title}
        tabIndex={-1}
        data-slot="tray-drawer"
        style={{ [large ? 'x' : 'y']: at, [large ? 'y' : 'x']: 0 }}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || event.defaultPrevented) return;
          event.preventDefault();
          onClose();
        }}
        className={`${DRAWER_CLASS} ${large ? DRAWER_COLUMN_CLASS : DRAWER_PHONE_CLASS}`}
      >
        <GestureProvider>
          <GestureZone
            trapped
            style={large ? SELECTABLE : undefined}
            className={ZONE_CLASS}
          >
            <SwipeUpDown enabled={!large && present} drag={drag} />
            {!large && (
              <div aria-hidden="true" className={`${SHEET_GRIP} mt-2.5`} />
            )}
            <div className={HEAD_CLASS}>
              <h2 className="min-w-0 truncate text-control font-semibold">
                {title}
              </h2>
              <div className="flex min-w-0 flex-1 items-center pl-1">
                {note}
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close"
                className="text-muted-foreground"
                onClick={onClose}
              >
                <XIcon aria-hidden />
              </Button>
            </div>
            {children}
          </GestureZone>
        </GestureProvider>
      </motion.div>
    </>
  );
}
