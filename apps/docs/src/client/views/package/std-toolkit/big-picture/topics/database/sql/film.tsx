import type { FilmProps } from '../../../../../../shared/big-picture/index.ts';
import {
  Arrow,
  Film,
  Part,
  Slab,
  Words,
} from '../../../../../../shared/film/index.ts';

const COLOURS = { task: 'honey', project: 'leaf' } as const;
const TABLES = [
  { name: 'Tasks', x: 82 },
  { name: 'Projects', x: 238 },
] as const;
const TASKS = ['Book flights', 'Pack bags'] as const;

export function SqlFilm({ reached }: FilmProps) {
  const inTables = reached('table');
  const isJoined = reached('join');
  return (
    <Film>
      <Part at={[160, inTables ? 20 : 40]} isShown={!inTables}>
        <Slab
          size={[250, 44]}
          fill="panel"
          says="Tasks in Summer trip?"
          textSize={18}
        />
      </Part>
      {TABLES.map(({ name, x }, i) => (
        <Part key={name} at={[x, 110]} isShown={inTables} after={i * 0.14}>
          <Slab size={[148, 176]} fill="panel" />
          <Words at={[0, -64]} size={17}>
            {name}
          </Words>
        </Part>
      ))}
      {TASKS.map((name, i) => (
        <Part
          key={name}
          at={inTables ? [82, 96 + i * 52] : [160, 110 + i * 52]}
          isShown={reached('get')}
          after={i * 0.1}
        >
          <Slab size={[124, 40]} fill={COLOURS.task} says={name} />
        </Part>
      ))}
      <Part at={[238, 122]} isShown={inTables} after={0.3}>
        <Slab size={[124, 40]} fill={COLOURS.project} says="Summer trip" />
      </Part>
      {TASKS.map((name, i) => (
        <Arrow
          key={name}
          from={[146, 96 + i * 52]}
          to={[172, 116 + i * 12]}
          isShown={isJoined}
        />
      ))}
    </Film>
  );
}
