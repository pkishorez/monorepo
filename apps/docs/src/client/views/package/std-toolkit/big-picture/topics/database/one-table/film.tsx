import type { FilmProps } from '../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Slab,
  Words,
} from '../../../../../../shared/film/index.ts';

const COLOURS = { task: 'clay', project: 'sky', person: 'honey' } as const;
const ROWS = [
  { name: 'Home', fill: COLOURS.project, first: 1, together: 0 },
  { name: 'Buy milk', fill: COLOURS.task, first: 3, together: 1 },
  { name: 'Ada', fill: COLOURS.person, first: 5, together: 2 },
  { name: 'Work', fill: COLOURS.project, first: 4, together: 3 },
  { name: 'Send plan', fill: COLOURS.task, first: 0, together: 4 },
  { name: 'Ben', fill: COLOURS.person, first: 2, together: 5 },
] as const;
const GROUPS = [0, 1];
const rowAt = (place: number, isGrouped: boolean) =>
  44 + place * 23 + (isGrouped ? (place > 2 ? 6 : -2) : 2);

export function OneTableFilm({ reached }: FilmProps) {
  const isGrouped = reached('together');
  return (
    <Film>
      <Part at={[160, 12]} isShown={reached('name')}>
        <Words size={18}>Single table design</Words>
      </Part>
      <Part at={[160, 104]} isShown={reached('table')}>
        <Slab size={[176, 152]} fill="card" />
      </Part>
      {GROUPS.map((group) => (
        <Part
          key={group}
          at={[160, rowAt(group * 3 + 1, true)]}
          isShown={isGrouped}
          after={0.5}
        >
          <Slab size={[166, 74]} fill="stone-soft" />
        </Part>
      ))}
      {ROWS.map(({ name, fill, first, together }, i) => (
        <Part
          key={name}
          at={
            reached('everything')
              ? [160, rowAt(isGrouped ? together : first, isGrouped)]
              : [i % 2 ? 300 : 20, rowAt(first, false)]
          }
          isShown={reached('everything')}
          after={isGrouped ? 0 : first * 0.07}
        >
          <Slab size={[152, 21]} fill={fill} says={name} />
        </Part>
      ))}
    </Film>
  );
}
