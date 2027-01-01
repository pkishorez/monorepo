import { motion } from 'motion/react';
import { SearchIcon } from 'lucide-react';
import { useSteps } from '../../../../shared/landing/index.ts';
import { Chip, MOVE, Panel, Swap } from './pieces.tsx';

const ROWS = [
  { title: 'Book flights', project: 'Trip', day: 'Today' },
  { title: 'Fix door', project: 'Home', day: 'Friday' },
  { title: 'Pack bags', project: 'Trip', day: 'Friday' },
  { title: 'Buy milk', project: 'Home', day: 'Today' },
] as const;
type Row = (typeof ROWS)[number];
const QUESTIONS: readonly {
  readonly asks: string;
  readonly isMatch: (row: Row) => boolean;
}[] = [
  { asks: 'What is in Trip?', isMatch: ({ project }) => project === 'Trip' },
  { asks: 'What is due today?', isMatch: ({ day }) => day === 'Today' },
  { asks: 'What is due Friday?', isMatch: ({ day }) => day === 'Friday' },
];
const SECONDS = [2.8, 2.8, 2.8];
const ROW_HEIGHT = 48;

export function QuestionScene() {
  const { ref, step } = useSteps(SECONDS);
  const question = QUESTIONS[step];
  const isMatch = (row: Row) => question?.isMatch(row) === true;
  const inOrder = [
    ...ROWS.filter(isMatch),
    ...ROWS.filter((row) => !isMatch(row)),
  ];
  return (
    <div ref={ref} className="flex w-full max-w-sm flex-col gap-3">
      <div className="flex h-11 items-center gap-2.5 rounded-full bg-foreground px-4 text-label font-medium text-background">
        <SearchIcon className="size-4" />
        <Swap id={question?.asks ?? ''}>{question?.asks}</Swap>
      </div>
      <Panel className="p-2">
        <div className="relative" style={{ height: ROWS.length * ROW_HEIGHT }}>
          {ROWS.map((row) => (
            <motion.div
              key={row.title}
              initial={false}
              animate={{
                y: inOrder.indexOf(row) * ROW_HEIGHT,
                opacity: isMatch(row) ? 1 : 0.35,
              }}
              transition={MOVE}
              className="absolute inset-x-0 top-0 flex h-12 items-center gap-2 px-3 text-label"
            >
              <span className="flex-1">{row.title}</span>
              <Chip colour={row.project === 'Trip' ? 'leaf' : 'honey'}>
                {row.project}
              </Chip>
              <Chip colour="ice">{row.day}</Chip>
            </motion.div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
