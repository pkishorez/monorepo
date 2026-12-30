import { motion } from 'motion/react';
import { LANDS } from './motion.ts';

export function AppsShown({
  at,
  size,
  isStill,
  delay,
}: {
  readonly at: ReadonlyArray<readonly [number, number]>;
  readonly size: number;
  readonly isStill: boolean;
  readonly delay: number;
}) {
  return (
    <g stroke="none">
      {at.map(([x, y], place) => (
        <motion.rect
          key={`${x}-${y}`}
          x={x}
          y={y}
          width={size}
          height={size}
          rx={size / 4}
          className={place === 0 ? 'fill-success' : 'fill-foreground/25'}
          initial={isStill ? { opacity: 0 } : { opacity: 0, scale: 0.4, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ ...LANDS, delay: delay + place * 0.06 }}
        />
      ))}
    </g>
  );
}
