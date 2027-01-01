import { motion } from 'motion/react';
import type { SceneProps } from '../../../../shared/landing/index.ts';
import { Columns, RULE, Shown, Verdict } from './pieces.tsx';

const COLUMNS = 'grid-cols-[1.25fr_1.25fr_1fr]';
const ROW = `grid ${COLUMNS} h-14 items-center gap-x-3 border-b ${RULE}`;

export function AgentScene({ step }: SceneProps) {
  return (
    <Columns columns={COLUMNS} names={['The agent', 'Old tasks', 'The test']}>
      <motion.div
        initial={false}
        animate={{ x: step === 1 ? [0, -5, 5, -3, 3, 0] : 0 }}
        transition={{ duration: 0.45 }}
        className={ROW}
      >
        <span>Edits version 1</span>
        <Shown when={step > 0}>Cannot be read</Shown>
        <Shown when={step > 0}>
          <Verdict isGood={false}>Fails</Verdict>
        </Shown>
      </motion.div>
      <div className={ROW}>
        <Shown when={step > 1}>Adds version 2</Shown>
        <Shown when={step > 2}>Still work</Shown>
        <Shown when={step > 2}>
          <Verdict isGood>Passes</Verdict>
        </Shown>
      </div>
    </Columns>
  );
}
