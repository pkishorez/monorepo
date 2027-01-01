import type { FilmProps } from '../../../../../../shared/big-picture/index.ts';
import {
  Arrow,
  Ask,
  Cells,
  Film,
  Part,
  Sheet,
  Slab,
} from '../../../../../../shared/film/index.ts';

const COLOURS = { task: 'honey', project: 'leaf' } as const;
const TASKS = [
  { name: 'Book flights', project: '1' },
  { name: 'Pack bags', project: '1' },
  { name: 'Buy milk', project: '2' },
] as const;
const PROJECTS = [
  { name: 'Trip', number: '1' },
  { name: 'Home', number: '2' },
] as const;
const row = (i: number) => 66 + i * 42;

export function SqlFilm({ reached }: FilmProps) {
  const isPointed = reached('number');
  const isAsked = reached('query');
  const isJoined = reached('join');
  return (
    <Film>
      <Part at={[104, 92]} isShown={reached('tasks')}>
        <Sheet size={[196, 168]} title="Tasks" />
        {TASKS.map(({ name, project }, i) => (
          <Part
            key={name}
            at={[0, row(i) - 92]}
            isQuiet={isJoined && project !== '1'}
          >
            <Cells
              cells={[
                { says: name, width: 128, fill: COLOURS.task },
                {
                  says: project,
                  width: 36,
                  fill: isPointed ? COLOURS.project : 'card',
                },
              ]}
            />
          </Part>
        ))}
      </Part>
      <Part at={[316, 92]} isShown={reached('projects')}>
        <Sheet size={[152, 168]} title="Projects" />
        {PROJECTS.map(({ name, number }, i) => (
          <Part
            key={name}
            at={[0, row(i) - 92]}
            isQuiet={isJoined && number !== '1'}
          >
            <Cells
              cells={[
                {
                  says: number,
                  width: 36,
                  fill: isPointed ? COLOURS.project : 'card',
                },
                { says: name, width: 84, fill: COLOURS.project },
              ]}
            />
          </Part>
        ))}
      </Part>
      <Arrow
        from={[192, row(0)]}
        to={[248, row(0)]}
        isShown={isPointed && !isAsked}
      />
      <Arrow
        from={[192, row(2)]}
        to={[248, row(1) + 4]}
        isShown={isPointed && !isAsked}
      />
      {TASKS.slice(0, 2).map(({ name }, i) => (
        <Part
          key={name}
          at={isJoined ? [156, 256 + i * 40] : [84, row(i)]}
          isShown={isJoined}
        >
          <Slab
            size={[136, 34]}
            fill={COLOURS.task}
            says={name}
            textSize={15}
          />
        </Part>
      ))}
      {TASKS.slice(0, 2).map(({ name }, i) => (
        <Part
          key={name}
          at={isJoined ? [276, 256 + i * 40] : [336, row(0)]}
          isShown={isJoined}
          after={0.15}
        >
          <Slab size={[96, 34]} fill={COLOURS.project} says="Trip" />
        </Part>
      ))}
      <Part at={[200, 206]} isShown={isAsked}>
        <Ask says="Tasks in Trip, with its name" width={248} />
      </Part>
    </Film>
  );
}
