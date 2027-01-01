import type { FilmProps } from '../../../../../../../shared/big-picture/index.ts';
import {
  Ask,
  Cells,
  Cross,
  Film,
  Part,
  Shake,
  Sheet,
  Spotlight,
  Words,
} from '../../../../../../../shared/film/index.ts';
import { IndexKeys, IndexRows, inPlace, TASKS } from '../shared/index.ts';

const MOVED = TASKS.map((task) =>
  task.id === '4' ? { ...task, day: 'Friday' } : task,
);
const BOTH = [
  {
    name: 'Primary index',
    x: 102,
    ids: '1324',
    first: 2,
    by: 'project',
    fill: 'leaf',
  },
  {
    name: 'Secondary index',
    x: 298,
    ids: '1423',
    first: 1,
    by: 'day',
    fill: 'ice',
  },
] as const;

export function SecondaryIndexFilm({ reached }: FilmProps) {
  const isToday = reached('today');
  const hasSecond = reached('secondary');
  const isFailed = reached('fails') && !hasSecond;
  const isByDay = reached('day');
  const isByTitle = reached('title');
  const isAgain = reached('again');
  const isMoved = reached('friday');
  const isFound = reached('found') && !isMoved;
  const isBoth = reached('same');
  const isAsking = (isToday && !hasSecond) || (isAgain && !isMoved);
  return (
    <Film>
      <Part at={[200, 0]} isShown={!isBoth}>
        <g transform="translate(-200 0)">
          <IndexRows
            columns={
              isByDay
                ? ['day', 'title', 'id', 'project']
                : ['project', 'id', 'title', 'day']
            }
            ids={isByTitle ? '1423' : isByDay ? '4132' : '1324'}
            first={isMoved ? 1 : 2}
            tasks={isMoved ? MOVED : TASKS}
            isQuiet={({ id, day }) =>
              isMoved ? id !== '4' : (isFailed || isFound) && day !== 'Today'
            }
          />
          <IndexKeys
            sort={isByDay ? 'title' : 'id'}
            hasPartition={!hasSecond || isByDay}
            hasSort={!hasSecond || isByTitle}
          />
          <Part at={[hasSecond ? 304 : 296, 24]} isShown={!isAsking}>
            <Words size={18}>
              {hasSecond ? 'Secondary index' : 'Primary index'}
            </Words>
          </Part>
          <Part at={[296, 22]} isShown={isAsking}>
            <Shake when={isFailed}>
              <Ask says="Due today?" width={130} />
            </Shake>
          </Part>
          <Cross at={[362, 8]} isShown={isFailed} />
          <Spotlight at={[200, 124]} size={[372, 90]} isShown={isFound} />
        </g>
      </Part>
      {BOTH.map(({ name, x, ids, first, by, fill }) => (
        <Part key={name} at={[x, 160]} isShown={isBoth} after={0.2}>
          <Sheet size={[188, 272]} />
          <Words at={[0, -112]} size={18}>
            {name}
          </Words>
          {MOVED.map((task) => (
            <Part
              key={task.id}
              at={[0, -66 + inPlace(ids.indexOf(task.id), first, 46)]}
            >
              <Cells
                cells={[
                  { says: task[by], width: 62, fill },
                  { says: task.title, width: 104, fill: 'honey' },
                ]}
                height={38}
              />
            </Part>
          ))}
        </Part>
      ))}
    </Film>
  );
}
