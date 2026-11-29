import { useRef } from 'react';
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
} from 'motion/react';
import { SPRING } from '@kestack/web-platform/ui/foundations';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * The spring, on something a finger moves: drag the handle and let go,
 * and it returns from the speed it was thrown at, without bouncing.
 * With reduced motion asked for, it jumps straight back instead: the
 * return is started by hand, so it checks that itself.
 */

export function Spring() {
  const track = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const reduced = useReducedMotion();
  const release = () => {
    if (reduced) x.set(0);
    else animate(x, 0, { ...SPRING, velocity: x.getVelocity() });
  };
  return (
    <Panel>
      <div className="space-y-3 p-1">
        <div
          ref={track}
          className="relative flex h-14 items-center justify-center rounded-full bg-muted"
        >
          <motion.div
            drag="x"
            dragConstraints={track}
            dragElastic={0.1}
            dragMomentum={false}
            style={{ x }}
            onDragEnd={release}
            className="size-10 cursor-grab touch-none rounded-full bg-primary shadow-sm active:cursor-grabbing"
            aria-label="Drag me"
          />
        </div>
        <p className="font-mono text-[11px] text-muted-foreground">
          {`{ type: 'spring', visualDuration: ${SPRING.visualDuration}, bounce: ${SPRING.bounce} }`}
        </p>
      </div>
    </Panel>
  );
}
