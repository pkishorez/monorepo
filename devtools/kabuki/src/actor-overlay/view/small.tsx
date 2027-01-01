import { Maximize2Icon } from 'lucide-react';
import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  cn,
  SPRING,
  useReduceMotion,
} from '@kestack/web-platform/ui/foundations';
import { isBelow } from '../shared/index.ts';
import type { Place } from '../shared/index.ts';

export function Small({
  place,
  onExpand,
  children,
}: {
  readonly place: Place;
  readonly onExpand: () => void;
  readonly children: ReactNode;
}) {
  const below = isBelow(place);
  const away = { opacity: 0, scale: useReduceMotion() ? 1 : 0.92 };
  return (
    <motion.div
      role="region"
      aria-label="Player"
      data-slot="small-player"
      data-opens={below ? 'down' : 'up'}
      initial={away}
      animate={{ opacity: 1, scale: 1 }}
      exit={away}
      transition={SPRING}
      style={{ transformOrigin: `${place.x * 100}% ${below ? 0 : 100}%` }}
      onMouseDown={(event) => event.preventDefault()}
      className="group/player pointer-events-auto relative flex min-h-0 flex-col text-popover-foreground [--expand-room:3rem]"
    >
      {children}
      <Button
        variant="ghost"
        size="icon"
        aria-label="Show it all"
        title="Show it all"
        className={cn('absolute right-1', below ? 'top-1' : 'bottom-1')}
        onClick={onExpand}
      >
        <Maximize2Icon aria-hidden />
      </Button>
    </motion.div>
  );
}
