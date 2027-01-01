import type { FilmProps } from '../../../../../../shared/big-picture/index.ts';
import {
  Cells,
  Film,
  Part,
  Sheet,
  Slab,
  Spotlight,
  Words,
} from '../../../../../../shared/film/index.ts';

const OPERATIONS = [
  { name: 'Insert', says: '' },
  { name: 'Query', says: 'Due today?' },
  { name: 'Get', says: 'Home, 4' },
  { name: 'Update', says: '' },
  { name: 'Delete', says: 'Home, 4' },
] as const;
const TASKS = [
  { id: '1', title: 'Book flights', project: 'Trip', day: 'Today' },
  { id: '2', title: 'Fix door', project: 'Home', day: 'Friday' },
  { id: '3', title: 'Pack bags', project: 'Trip', day: 'Friday' },
  { id: '4', title: 'Buy milk', project: 'Home', day: 'Today' },
] as const;
const MINE = '4';
const ASKED = 84;
const row = (i: number) => 168 + i * 41;

export function OperationsFilm({ reached }: FilmProps) {
  const now = OPERATIONS.findLast(({ name }) => reached(name.toLowerCase()));
  const isFound = reached('found') && now?.name === 'Query';
  const isGot = now?.name === 'Get';
  const isFriday = reached('friday');
  const isDeleted = reached('delete');
  const isOther = reached('projects');
  const isIn = reached('insert');
  return (
    <Film>
      {OPERATIONS.map(({ name }, i) => (
        <Part key={name} at={[41 + i * 79.5, 24]}>
          <Slab
            size={[74, 40]}
            fill={isOther || now?.name === name ? 'clay' : 'panel'}
            says={name}
          />
        </Part>
      ))}
      <Part at={[200, 216]}>
        <Sheet size={[392, 200]} title={isOther ? '' : 'Tasks'} />
        <Part at={[0, -80]} isShown={isOther}>
          <Words>Projects</Words>
        </Part>
      </Part>
      {OPERATIONS.filter(({ says }) => says !== '').map(({ name, says }) => (
        <Part
          key={name}
          at={[200, ASKED]}
          isShown={now?.name === name && !isOther}
        >
          <Slab size={[168, 40]} fill="plum" says={says} textSize={18} />
        </Part>
      ))}
      {TASKS.map(({ id, title, project, day }, i) => {
        const isMine = id === MINE;
        return (
          <Part
            key={id}
            at={[200, isMine && !isIn ? ASKED : row(i)]}
            isShown={!isOther && !(isMine && isDeleted)}
            isQuiet={(isFound && day !== 'Today') || (isGot && !isMine)}
          >
            <Cells
              cells={[
                { says: id, width: 46, fill: 'sand' },
                { says: title, width: 126, fill: 'honey' },
                { says: project, width: 86, fill: 'leaf' },
                {
                  says: isMine && isFriday ? 'Friday' : day,
                  width: 86,
                  fill: 'ice',
                },
              ]}
              height={36}
              textSize={17}
            />
          </Part>
        );
      })}
      {['Trip', 'Home'].map((name, i) => (
        <Part key={name} at={[200, row(i)]} isShown={isOther} after={0.3}>
          <Slab size={[354, 36]} fill="leaf" says={name} textSize={17} />
        </Part>
      ))}
      <Spotlight
        at={[200, row(3)]}
        size={[354, 36]}
        isShown={isGot || (now?.name === 'Update' && !isDeleted)}
      />
    </Film>
  );
}
