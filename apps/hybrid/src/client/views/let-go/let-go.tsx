import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { ArrowRightIcon } from 'lucide-react';
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
} from 'motion/react';
import { GestureZone, useSwipe } from '@kestack/use-gesture';
import type { SwipeRelease } from '@kestack/use-gesture/types';
import { SPRING, cn, feedback } from '@kestack/web-platform/ui/foundations';

const HANDLE_PX = 56;
const SHARE = 0.4;
const REST_MS = 450;

type Said = 'idle' | 'stays' | 'goes' | 'went' | 'flicked' | 'short' | 'turned';

const WORDS: Record<Said, string> = {
  idle: 'Drag it right with a finger, and let go',
  stays: 'Let go now, and it stays',
  goes: 'Let go now, and it goes',
  went: 'It went: you were past the line',
  flicked: 'It went: a quick flick is enough',
  short: 'It stayed: you were short of the line',
  turned: 'It stayed: you turned back',
};

export function LetGo() {
  const zone = useRef<HTMLDivElement>(null);
  const [said, setSaid] = useState<Said>('idle');
  return (
    <div className="space-y-3">
      <GestureZone
        ref={zone}
        className="relative h-18 overflow-hidden rounded-2xl bg-card shadow-card select-none"
      >
        <Track zone={zone} said={said} onSaid={setSaid} />
      </GestureZone>
      <p aria-live="polite" className="text-center text-label">
        {WORDS[said]}
      </p>
    </div>
  );
}

function Track({
  zone,
  said,
  onSaid,
}: {
  readonly zone: RefObject<HTMLDivElement | null>;
  readonly said: Said;
  readonly onSaid: (said: Said) => void;
}) {
  const [span, setSpan] = useState(240);
  const x = useMotionValue(0);
  const isPast = said === 'goes' || said === 'went' || said === 'flicked';

  useLayoutEffect(() => {
    const element = zone.current;
    if (element === null) return;
    const measure = () => setSpan(element.clientWidth - HANDLE_PX - 16);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [zone]);

  const go = async ({ offset, velocity }: SwipeRelease) => {
    onSaid(offset >= span * SHARE ? 'went' : 'flicked');
    await animate(x, span, { ...SPRING, velocity });
    await animate(x, 0, { ...SPRING, delay: REST_MS / 1000 });
  };

  const swipe = useSwipe({
    direction: 'right',
    travel: () => ({ span }),
    onPass: (passed) => {
      feedback('pass');
      onSaid(passed ? 'goes' : 'stays');
    },
    onStart: () => onSaid('stays'),
    onCommit: (at) => void go(at),
    onCancel: (reason) => {
      onSaid(reason === 'reversed' ? 'turned' : 'short');
      animate(x, 0, SPRING);
    },
  });
  useMotionValueEvent(swipe.offset, 'change', (offset) => {
    if (swipe.state === 'tracking' || offset > 0) x.set(Math.min(offset, span));
  });

  return (
    <>
      <span
        aria-hidden
        style={{ left: 8 + HANDLE_PX + span * SHARE }}
        className={cn(
          'absolute inset-y-0 border-l-2 border-dashed transition-colors duration-150 ease-out',
          isPast ? 'border-foreground' : 'border-border',
        )}
      />
      <span
        aria-hidden
        style={{ left: 8 + HANDLE_PX + span * SHARE }}
        className="absolute bottom-2 pl-2 text-caption text-muted-foreground tabular-nums"
      >
        40%
      </span>
      <motion.span
        aria-hidden
        style={{ x, width: HANDLE_PX }}
        className="absolute inset-y-2 left-2 flex items-center justify-center rounded-control bg-foreground text-background"
      >
        <ArrowRightIcon className="size-5" />
      </motion.span>
    </>
  );
}
