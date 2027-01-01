import type { FilmProps } from '../../../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Slab,
  Tick,
  Words,
} from '../../../../../../../../../shared/film/index.ts';

const CHANGES = [
  {
    name: 'Pack bags',
    was: 'Open',
    is: 'Done',
    cue: 'finish',
    fill: 'honey',
    y: 64,
    near: 78,
  },
  {
    name: 'Summer trip',
    was: '1 left',
    is: '0 left',
    cue: 'count',
    fill: 'leaf',
    y: 156,
    near: 142,
  },
] as const;

export function TransactionFilm({ reached }: FilmProps) {
  const isOne = reached('one');
  const inTable = reached('table');
  return (
    <Film>
      <Part at={[160, 110]} isShown={isOne}>
        <Slab size={[304, inTable ? 208 : 156]} fill="panel" />
      </Part>
      {CHANGES.map(({ name, was, is, cue, fill, y, near }) => (
        <Part key={name} at={[160, isOne ? near : y]}>
          <Slab size={[272, 56]} fill={fill} />
          <Words at={[-118, 0]} align="start" size={18} ink="var(--on-colour)">
            {name}
          </Words>
          <Part at={[92, 0]}>
            <Slab
              size={[68, 34]}
              fill="card"
              says={reached(cue) ? is : was}
              textSize={15}
            />
          </Part>
        </Part>
      ))}
      <Part at={[160, 28]} isShown={inTable}>
        <Words size={15}>One table</Words>
      </Part>
      <Tick at={[160, 190]} isShown={inTable} />
    </Film>
  );
}
