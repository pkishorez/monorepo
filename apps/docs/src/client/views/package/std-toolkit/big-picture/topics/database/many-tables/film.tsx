import type { FilmProps } from '../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Slab,
  Words,
} from '../../../../../../shared/film/index.ts';

const COLOURS = { tasks: 'clay', projects: 'sky', people: 'honey' } as const;
const TABLES = [
  { name: 'Tasks', fill: COLOURS.tasks, x: 54, row: 'Milk' },
  { name: 'Projects', fill: COLOURS.projects, x: 160, row: 'Home' },
  { name: 'People', fill: COLOURS.people, x: 266, row: 'Ada' },
] as const;
const ROWS = [50, 74, 98];
const JOINED = 156;

export function ManyTablesFilm({ reached }: FilmProps) {
  const isJoined = reached('join');
  return (
    <Film>
      {TABLES.map(({ name, fill, x }, i) => (
        <Part
          key={name}
          at={[x, 66]}
          isShown={reached('kinds')}
          after={i * 0.3}
        >
          <Slab size={[96, 124]} fill="card" />
          <Words at={[0, -43]}>{name}</Words>
          {ROWS.map((y) => (
            <g key={y} transform={`translate(0 ${y - 66})`}>
              <Slab size={[78, 18]} fill={fill} />
            </g>
          ))}
        </Part>
      ))}
      {TABLES.map(({ name, fill, x, row }, i) => (
        <Part
          key={name}
          at={isJoined ? [160 + (i - 1) * 80, JOINED] : [x, 74]}
          isShown={isJoined}
          after={i * 0.12}
        >
          <Slab size={[80, 32]} fill={fill} says={row} />
        </Part>
      ))}
    </Film>
  );
}
