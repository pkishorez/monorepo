import type { SceneProps } from '../../../../shared/landing/index.ts';
import { Columns, RULE, Shown } from './pieces.tsx';

const COLUMNS = 'grid-cols-[1.4fr_1fr_1fr]';
const ROWS = [
  { title: 'Book flights', day: 'Today' },
  { title: 'Pack bags', day: 'Friday' },
  { title: 'Buy milk', day: 'Today' },
] as const;

export function ShapeScene({ step }: SceneProps) {
  return (
    <Columns
      columns={COLUMNS}
      names={[
        'Title',
        'Day',
        <Shown
          key="who"
          when={step > 0}
          className="font-semibold text-foreground"
        >
          Who
        </Shown>,
      ]}
    >
      {ROWS.map(({ title, day }, i) => (
        <div
          key={title}
          className={`grid h-12 items-center gap-x-3 border-b ${RULE} ${COLUMNS}`}
        >
          <span>{title}</span>
          <span>{day}</span>
          <span className="relative flex h-7 items-center">
            <span
              className={`absolute inset-y-0 -left-2.5 w-20 rounded-inset transition-[border-color,background-color] duration-300 ${step > i + 1 ? 'border-0 bg-(--plum-soft) shadow-popup' : step > 0 ? 'border-[1.5px] border-dashed border-foreground/25' : ''}`}
            />
            <Shown when={step > i + 1} className="relative">
              Nobody
            </Shown>
          </span>
        </div>
      ))}
    </Columns>
  );
}
