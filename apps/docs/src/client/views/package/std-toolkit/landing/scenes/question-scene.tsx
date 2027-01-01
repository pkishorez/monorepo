import { motion } from 'motion/react';
import type { SceneProps } from '../../../../shared/landing/index.ts';
import { Columns, MOVE, Shown } from './pieces.tsx';

const ROWS = [
  { title: 'Book flights', project: 'Trip', day: 'Today', places: [0, 0] },
  { title: 'Pack bags', project: 'Trip', day: 'Friday', places: [1, 2] },
  { title: 'Buy milk', project: 'Home', day: 'Today', places: [2, 1] },
  { title: 'Fix door', project: 'Home', day: 'Friday', places: [3, 3] },
] as const;
const ROW = 44;
const COLUMNS = 'grid-cols-[1.4fr_1fr_1fr]';
const faded = (isAsked: boolean) =>
  `transition-opacity duration-300 ${isAsked ? '' : 'opacity-35'}`;

export function QuestionScene({ step }: SceneProps) {
  const isByDay = step > 1;
  const isAsked = step > 0;
  return (
    <div>
      <p className="grid pb-4 text-[1.0625rem] font-semibold">
        <Shown when={isAsked && !isByDay} className="col-start-1 row-start-1">
          Which tasks are in Trip?
        </Shown>
        <Shown when={isByDay} className="col-start-1 row-start-1">
          Which tasks are due today?
        </Shown>
      </p>
      <Columns columns={COLUMNS} names={['Title', 'Project', 'Day']}>
        <div className="relative my-2" style={{ height: ROWS.length * ROW }}>
          <span
            className={`lit absolute -inset-x-2 top-0 h-22 rounded-control transition-opacity duration-300 @2xl/page:-inset-x-3 ${isAsked ? '' : 'opacity-0'}`}
          />
          {ROWS.map(({ title, project, day, places }) => {
            const isFound = isByDay ? day === 'Today' : project === 'Trip';
            return (
              <motion.div
                key={title}
                initial={false}
                animate={{ y: places[isByDay ? 1 : 0] * ROW }}
                transition={MOVE}
                className="absolute inset-x-0 top-0"
              >
                <div
                  className={`grid h-11 items-center gap-x-3 ${COLUMNS} ${faded(!isAsked || isFound)}`}
                >
                  <span>{title}</span>
                  <span>{project}</span>
                  <span>{day}</span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </Columns>
    </div>
  );
}
