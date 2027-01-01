import { motion } from 'motion/react';
import type { SceneProps } from '../../../../shared/landing/index.ts';
import { Columns, Dot, MOVE } from './pieces.tsx';

const KINDS = [
  { name: 'Projects', colour: 'ice' },
  { name: 'Tasks in Trip', colour: 'leaf' },
  { name: 'Tasks in Home', colour: 'honey' },
] as const;
const ROWS = [
  { name: 'Trip', kind: 0, place: 0 },
  { name: 'Book flights', kind: 1, place: 2 },
  { name: 'Home', kind: 0, place: 1 },
  { name: 'Buy milk', kind: 2, place: 4 },
  { name: 'Pack bags', kind: 1, place: 3 },
  { name: 'Fix door', kind: 2, place: 5 },
] as const;
const ROW = 40;
const GAP = 24;
const HEIGHT = ROWS.length * ROW + (KINDS.length - 1) * GAP;

export function TableScene({ step }: SceneProps) {
  const isGrouped = step > 0;
  return (
    <Columns columns="grid-cols-2" names={['Name', 'Group']}>
      <div className="relative my-1.5" style={{ height: HEIGHT }}>
        {KINDS.slice(1).map(({ name }, i) => (
          <span
            key={name}
            className={`absolute inset-x-0 h-px bg-foreground/10 transition-opacity duration-300 ${isGrouped ? 'delay-500' : 'opacity-0'}`}
            style={{ top: (i + 1) * (2 * ROW + GAP) - GAP / 2 }}
          />
        ))}
        {ROWS.map(({ name, kind, place }, i) => (
          <motion.div
            key={name}
            initial={false}
            animate={{ y: isGrouped ? place * ROW + kind * GAP : i * 48 + 4 }}
            transition={MOVE}
            className="absolute inset-x-0 top-0 grid h-10 grid-cols-2 items-center gap-x-3"
          >
            <span>{name}</span>
            <Dot colour={KINDS[kind].colour}>{KINDS[kind].name}</Dot>
          </motion.div>
        ))}
      </div>
    </Columns>
  );
}
