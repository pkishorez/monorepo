import { motion } from 'motion/react';
import {
  Box,
  ENTER,
  EXIT,
  Flash,
  Pill,
  Walkthrough,
  useWalkthrough,
} from '../../../../../shared/index.ts';

type Step = {
  readonly read: boolean;
  readonly partition?: string;
  readonly rows: number;
  readonly stale?: boolean;
  readonly stored: number;
  readonly caption: string;
};

const STEPS: ReadonlyArray<Step> = [
  {
    read: false,
    rows: 0,
    stored: 2,
    caption:
      'The Storage holds two tasks of the work board from last time. Nothing reads them, so none is loaded.',
  },
  {
    read: true,
    partition: 'from IndexedDB',
    rows: 2,
    stale: true,
    stored: 2,
    caption:
      'A Page reads BoardTasks for work. Its where opens that Partition, and the two stored tasks show at once, stale.',
  },
  {
    read: true,
    partition: 'Web Lock: this tab',
    rows: 3,
    stale: false,
    stored: 3,
    caption:
      'This tab holds the Partition’s Web Lock, so it fetches. A third task is stored, every tab hears it, and the rows are fresh.',
  },
  {
    read: false,
    partition: 'gcTime: 5s',
    rows: 0,
    stored: 3,
    caption:
      'The Page goes. The rows stay in memory for the gcTime, in case they are read again.',
  },
  {
    read: false,
    rows: 0,
    stored: 3,
    caption: 'Then they leave memory. The Storage keeps all three tasks.',
  },
];
const CAPTIONS = STEPS.map((each) => each.caption);

const TASKS = ['Plan the week', 'Water the plants', 'Call home'];

const reveal = (there: boolean) => ({
  initial: false as const,
  animate: there ? { opacity: 1, y: 0 } : { opacity: 0, y: 3 },
  transition: there ? ENTER : EXIT,
  'aria-hidden': !there,
});

export function PartitionPicture() {
  const walk = useWalkthrough(CAPTIONS);
  const { step, round } = walk;
  const now = STEPS[step]!;
  const flash = (when: number) =>
    step === when ? round * 10 + when : undefined;
  return (
    <Walkthrough walk={walk}>
      <div className="px-4 py-8 sm:px-8">
        <div className="mx-auto grid max-w-md gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Box name="tasks" compact />
            <div className="ml-4 space-y-2 border-l border-border pl-3">
              <Box name="user: ann" compact />
              <div className="ml-4 border-l border-border pl-3">
                <motion.div {...reveal(now.partition !== undefined)}>
                  <Box
                    name="boardId: work"
                    compact
                    flash={flash(1) ?? flash(3)}
                  >
                    <Pill className="whitespace-nowrap">
                      {now.partition ?? 'gcTime: 5s'}
                    </Pill>
                  </Box>
                </motion.div>
              </div>
            </div>
          </div>
          <motion.div
            {...reveal(now.read)}
            className="relative rounded-lg border border-border bg-background p-2 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
          >
            <p className="mb-1.5 flex items-center justify-between gap-2 text-[12px]">
              <span className="font-medium">BoardTasks</span>
              <span
                className={`font-mono text-[10px] transition-colors duration-300 ${step === 2 ? 'text-(--field-accent)' : 'text-muted-foreground'}`}
              >
                stale: {now.stale === false ? 'false' : 'true'}
              </span>
            </p>
            <ul className="space-y-1">
              {TASKS.map((task, index) => (
                <motion.li
                  key={task}
                  {...reveal(index < now.rows)}
                  className="rounded border border-border px-1.5 text-[10.5px] leading-[18px]"
                >
                  {task}
                </motion.li>
              ))}
            </ul>
            <Flash at={flash(1) ?? flash(2)} />
          </motion.div>
        </div>
        <div className="relative mx-auto mt-4 flex max-w-md items-center justify-between rounded-lg border border-dashed border-border px-3 py-2 text-[11px]">
          <span className="font-medium">Storage</span>
          <span className="font-mono text-[10px] text-muted-foreground">
            IndexedDB · {now.stored} tasks
          </span>
          <Flash at={flash(2) ?? flash(4)} />
        </div>
      </div>
    </Walkthrough>
  );
}
