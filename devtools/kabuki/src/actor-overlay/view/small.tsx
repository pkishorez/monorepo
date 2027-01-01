import { Maximize2Icon } from 'lucide-react';
import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { SPRING, useReduceMotion } from '@kestack/web-platform/ui/foundations';
import type { Place } from '../shared/index.ts';

export function Small({
  place: { x, y },
  onExpand,
  children,
}: {
  readonly place: Place;
  readonly onExpand: () => void;
  readonly children: ReactNode;
}) {
  const away = { opacity: 0, scale: useReduceMotion() ? 1 : 0.92 };
  return (
    <motion.div
      role="region"
      aria-label="Player"
      data-slot="small-player"
      initial={away}
      animate={{ opacity: 1, scale: 1 }}
      exit={away}
      transition={SPRING}
      style={{ transformOrigin: `${x * 100}% ${y < 0.5 ? 0 : 100}%` }}
      onMouseDown={(event) => event.preventDefault()}
      className="pointer-events-auto relative flex min-h-0 flex-col overflow-hidden rounded-sheet border border-border bg-popover text-popover-foreground shadow-popup [--expand-room:3rem]"
    >
      {children}
      <Button
        variant="ghost"
        size="icon"
        aria-label="Show it all"
        title="Show it all"
        className="absolute right-1 bottom-1"
        onClick={onExpand}
      >
        <Maximize2Icon aria-hidden />
      </Button>
    </motion.div>
  );
}
