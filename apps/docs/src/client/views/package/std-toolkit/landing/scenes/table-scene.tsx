import { motion } from 'motion/react';
import { useSteps } from '../../../../shared/landing/index.ts';
import { Chip, MOVE, Panel, Swap } from './pieces.tsx';

const ROWS = [
  { title: 'Trip', project: 'Trip', isProject: true },
  { title: 'Book flights', project: 'Trip', isProject: false },
  { title: 'Home', project: 'Home', isProject: true },
  { title: 'Buy milk', project: 'Home', isProject: false },
  { title: 'Pack bags', project: 'Trip', isProject: false },
  { title: 'Fix door', project: 'Home', isProject: false },
] as const;
type Row = (typeof ROWS)[number];
const GROUPS: readonly {
  readonly name: string;
  readonly holds: (row: Row) => boolean;
}[] = [
  { name: 'Projects', holds: ({ isProject }) => isProject },
  {
    name: 'Tasks in Trip',
    holds: ({ isProject, project }) => !isProject && project === 'Trip',
  },
  {
    name: 'Tasks in Home',
    holds: ({ isProject, project }) => !isProject && project === 'Home',
  },
];
const ROW_HEIGHT = 40;
const NAME_HEIGHT = 36;
const GROUP_HEIGHT = NAME_HEIGHT + 2 * ROW_HEIGHT;
const HEIGHT = GROUPS.length * GROUP_HEIGHT;
const SPREAD = HEIGHT / ROWS.length;
const SECONDS = [2.2, 4.6];

const placeInGroup = (row: Row) => {
  const group = GROUPS.findIndex(({ holds }) => holds(row));
  const before = ROWS.filter((one) => GROUPS[group]?.holds(one)).indexOf(row);
  return group * GROUP_HEIGHT + NAME_HEIGHT + before * ROW_HEIGHT;
};

export function TableScene() {
  const { ref, step } = useSteps(SECONDS);
  const isGrouped = step === 1;
  return (
    <div ref={ref} className="w-full max-w-sm">
      <Panel className="flow-root">
        <div className="flex h-14 items-center justify-between border-b-(length:--hairline) border-border px-5">
          <span className="text-label font-semibold">One table</span>
          <Swap
            id={isGrouped ? 'grouped' : 'mixed'}
            className="justify-items-end text-caption text-muted-foreground"
          >
            {isGrouped ? 'Kept in groups' : 'What you saved'}
          </Swap>
        </div>
        <div className="relative mt-1 mb-3" style={{ height: HEIGHT }}>
          {GROUPS.map(({ name }, i) => (
            <motion.span
              key={name}
              initial={false}
              animate={{ opacity: isGrouped ? 1 : 0 }}
              transition={{
                duration: 0.4,
                ease: 'easeInOut',
                delay: isGrouped ? 0.45 : 0,
              }}
              className="absolute inset-x-5 flex items-end pb-1 text-caption text-muted-foreground"
              style={{ top: i * GROUP_HEIGHT, height: NAME_HEIGHT }}
            >
              {name}
            </motion.span>
          ))}
          {ROWS.map((row, i) => (
            <motion.div
              key={row.title}
              initial={false}
              animate={{
                y: isGrouped
                  ? placeInGroup(row)
                  : i * SPREAD + (SPREAD - ROW_HEIGHT) / 2,
              }}
              transition={MOVE}
              className="absolute inset-x-5 top-0 flex h-10 items-center justify-between text-label"
            >
              {row.isProject ? (
                <>
                  <Chip colour={row.project === 'Trip' ? 'leaf' : 'honey'}>
                    {row.title}
                  </Chip>
                  <span className="text-caption text-muted-foreground">
                    Project
                  </span>
                </>
              ) : (
                <>
                  <span>{row.title}</span>
                  <Chip colour={row.project === 'Trip' ? 'leaf' : 'honey'}>
                    {row.project}
                  </Chip>
                </>
              )}
            </motion.div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
