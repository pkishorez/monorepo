import { motion } from 'motion/react';
import type { SceneProps } from '../../../../shared/landing/index.ts';
import { Columns, RULE, Shown, Verdict } from './pieces.tsx';

const COLUMNS = 'grid-cols-[1.3fr_1fr_1fr_1.3fr]';
const ROW = `grid ${COLUMNS} h-12 items-center gap-x-3 border-b ${RULE}`;

export function CheckScene({ step }: SceneProps) {
  return (
    <Columns columns={COLUMNS} names={['Title', 'Project', 'Day', '']}>
      <div className={ROW}>
        <span>Buy milk</span>
        <span>Home</span>
        <span>Today</span>
        <Shown when={step > 0}>
          <Verdict isGood>Saved</Verdict>
        </Shown>
      </div>
      <motion.div
        initial={false}
        animate={{ x: step > 1 ? [0, -5, 5, -3, 3, 0] : 0 }}
        transition={{ duration: 0.45 }}
        className={ROW}
      >
        <span
          className={`h-6 w-16 rounded-inset border-[1.5px] border-dashed transition-colors duration-300 ${step > 1 ? 'border-(--rose)' : 'border-foreground/25'}`}
        />
        <span>Trip</span>
        <span>Friday</span>
        <Shown when={step > 1}>
          <Verdict isGood={false}>Refused</Verdict>
        </Shown>
      </motion.div>
    </Columns>
  );
}
