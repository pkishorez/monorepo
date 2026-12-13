import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { GestureZone, useSwipe } from '@kestack/use-gesture';
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from 'motion/react';
import { SPRING } from '../../foundations/index.ts';

const Drag = createContext<{
  offset: MotionValue<number>;
  close: () => void;
} | null>(null);

/** Only touches starting inside this region may dismiss the viewer. */
export function DismissRegion({ children }: { readonly children: ReactNode }) {
  return (
    <GestureZone>
      <Tracking>{children}</Tracking>
    </GestureZone>
  );
}

function Tracking({ children }: { readonly children: ReactNode }) {
  const drag = useContext(Drag);
  const swipe = useSwipe({
    direction: 'down',
    reversal: 24,
    onCommit: () => drag?.close(),
    onCancel: () => {
      if (drag) void animate(drag.offset, 0, SPRING);
    },
  });
  useMotionValueEvent(swipe.offset, 'change', (value) =>
    drag?.offset.set(value),
  );
  return children;
}

/** Leave the trigger mounted so focus and motion can return to it. */
export function ImmersiveView({
  source,
  title,
  onClose,
  children,
}: {
  readonly source: HTMLElement;
  readonly title: string;
  readonly onClose: () => void;
  readonly children: (close: () => void) => ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const reduced = useReducedMotion();
  const [closing, setClosing] = useState(false);
  const offset = useMotionValue(0);
  const scale = useTransform(offset, [0, 350], [1, 0.85]);
  const close = () => setClosing(true);
  useLayoutEffect(() => {
    const element = dialog.current!;
    const root = element.ownerDocument.documentElement;
    const previous = root.style.overflow;
    element.showModal();
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = previous;
      element.close();
    };
  }, []);
  const rect = source.getBoundingClientRect();
  const origin =
    reduced || !source.isConnected || !rect.width
      ? { opacity: 0 }
      : {
          x: rect.left + rect.width / 2 - window.innerWidth / 2,
          y: rect.top + rect.height / 2 - window.innerHeight / 2,
          scale: Math.min(
            1,
            rect.width / window.innerWidth,
            rect.height / window.innerHeight,
          ),
          opacity: 0,
        };
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-foreground"
    >
      <motion.div
        className="size-full"
        initial={origin}
        animate={closing ? origin : { x: 0, y: 0, scale: 1, opacity: 1 }}
        transition={reduced ? { duration: 0.12 } : SPRING}
        onAnimationComplete={() => {
          if (closing) onClose();
        }}
      >
        <motion.div
          style={{
            paddingBlock:
              'env(safe-area-inset-top) env(safe-area-inset-bottom)',
            ...(reduced ? {} : { y: offset, scale }),
          }}
          className="flex size-full flex-col overflow-hidden bg-background"
        >
          <Drag.Provider value={{ offset, close }}>
            {children(close)}
          </Drag.Provider>
        </motion.div>
      </motion.div>
    </dialog>
  );
}
