import { CheckIcon, DatabaseIcon } from 'lucide-react';
import { useSteps } from '../../../../shared/landing/index.ts';
import { Chip, Panel } from './pieces.tsx';

const TASKS = [
  { title: 'Book flights', project: 'Trip', isDone: true },
  { title: 'Pack bags', project: 'Trip', isDone: false },
  { title: 'Buy milk', project: 'Home', isDone: false },
] as const;
const DATABASES = [
  { name: 'DynamoDB', where: 'On AWS' },
  { name: 'SQLite', where: 'In a file' },
  { name: 'IndexedDB', where: 'In the browser' },
] as const;
const PLACES = [
  '',
  'translate-x-full @2xl/page:translate-x-0 @2xl/page:translate-y-full',
  'translate-x-[200%] @2xl/page:translate-x-0 @2xl/page:translate-y-[200%]',
];
const SECONDS = [2.6, 2.6, 2.6];

export function DatabaseScene() {
  const { ref, step } = useSteps(SECONDS);
  return (
    <div
      ref={ref}
      aria-hidden
      className="flex flex-col items-center justify-center rounded-sheet bg-(--clay-soft) px-4 py-10 @2xl/page:flex-row @2xl/page:px-8 @2xl/page:py-14"
    >
      <Panel className="w-full max-w-sm @2xl/page:w-auto @2xl/page:flex-1">
        <p className="px-5 pt-4 pb-1 text-label font-semibold">Your app</p>
        <ul className="px-5 pb-3">
          {TASKS.map(({ title, project, isDone }) => (
            <li key={title} className="flex h-11 items-center gap-3">
              <span
                className={`grid size-5 place-items-center rounded-full ${isDone ? 'bg-foreground text-background' : 'ring-2 ring-foreground/20 ring-inset'}`}
              >
                {isDone && <CheckIcon className="size-3" strokeWidth={3} />}
              </span>
              <span className="flex-1 text-label">{title}</span>
              <Chip colour={project === 'Trip' ? 'leaf' : 'honey'}>
                {project}
              </Chip>
            </li>
          ))}
        </ul>
      </Panel>
      <span className="h-6 w-0.5 bg-foreground/15 @2xl/page:h-0.5 @2xl/page:w-5" />
      <span className="grid h-10 items-center rounded-full bg-foreground px-5 text-label font-semibold whitespace-nowrap text-background">
        std-toolkit
      </span>
      <span className="h-6 w-0.5 bg-foreground/15 @2xl/page:h-0.5 @2xl/page:w-5" />
      <div className="relative grid w-full max-w-sm grid-cols-3 rounded-sheet bg-foreground/5 @2xl/page:w-48 @2xl/page:grid-cols-1 @2xl/page:grid-rows-3">
        <span
          className={`absolute top-0 left-0 h-full w-1/3 p-1.5 transition-[translate] duration-700 ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none @2xl/page:h-1/3 @2xl/page:w-full ${PLACES[step]}`}
        >
          <span className="block size-full rounded-surface bg-card shadow-popup" />
        </span>
        {DATABASES.map(({ name, where }, i) => (
          <div
            key={name}
            className={`relative flex flex-col items-center gap-1 px-2 py-5 text-center @2xl/page:grid @2xl/page:grid-cols-[auto_1fr] @2xl/page:gap-x-3.5 @2xl/page:gap-y-0 @2xl/page:px-4 @2xl/page:py-4 @2xl/page:text-left transition-opacity duration-500 ${i === step ? '' : 'opacity-60'}`}
          >
            <DatabaseIcon
              className="size-5 @2xl/page:row-span-2"
              strokeWidth={1.75}
            />
            <span className="pt-1 text-label font-semibold @2xl/page:pt-0">
              {name}
            </span>
            <span className="text-caption text-muted-foreground">{where}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
