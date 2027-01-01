import { motion } from 'motion/react';
import { useSteps } from '../../../../shared/landing/index.ts';
import { Chip, Panel, Swap } from './pieces.tsx';

const ROWS = [
  { title: 'Book flights', day: 'Today' },
  { title: 'Pack bags', day: 'Friday' },
  { title: 'Buy milk', day: 'Today' },
] as const;
const SECONDS = [1.8, 1.4, 3.6];
const GRID = 'grid grid-cols-[1fr_4.5rem_5rem] items-center gap-2 px-5';

export function ShapeScene() {
  const { ref, step } = useSteps(SECONDS);
  const hasField = step > 0;
  const isFilled = step > 1;
  return (
    <div ref={ref} className="w-full max-w-sm">
      <Panel>
        <div className="flex h-14 items-center justify-between px-5">
          <span className="text-label font-semibold">Task</span>
          <Swap
            id={hasField ? 'two' : 'one'}
            className="text-caption text-muted-foreground"
          >
            {hasField ? 'Version 2' : 'Version 1'}
          </Swap>
        </div>
        <div
          className={`${GRID} h-9 border-y-(length:--hairline) border-border text-caption text-muted-foreground`}
        >
          <span>Title</span>
          <span>Day</span>
          <motion.span
            initial={false}
            animate={{ opacity: hasField ? 1 : 0, x: hasField ? 0 : 12 }}
            transition={{ duration: 0.5, ease: 'easeInOut' }}
          >
            Who
          </motion.span>
        </div>
        <div className="py-2">
          {ROWS.map(({ title, day }, i) => (
            <div key={title} className={`${GRID} h-12 text-label`}>
              <span>{title}</span>
              <span className="text-muted-foreground">{day}</span>
              <motion.span
                initial={false}
                animate={{ opacity: isFilled ? 1 : 0, x: isFilled ? 0 : 12 }}
                transition={{
                  duration: 0.5,
                  ease: 'easeInOut',
                  delay: isFilled ? i * 0.18 : 0,
                }}
              >
                <Chip colour="plum">Nobody</Chip>
              </motion.span>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
