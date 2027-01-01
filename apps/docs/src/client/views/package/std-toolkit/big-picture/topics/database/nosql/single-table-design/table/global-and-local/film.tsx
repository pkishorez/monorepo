import type { FilmProps } from '../../../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Slab,
  Tick,
  Words,
} from '../../../../../../../../../shared/film/index.ts';

const COLOURS = { group: 'clay', task: 'honey' } as const;
const INDEXES = [
  {
    name: 'Local',
    cue: 'local',
    x: 82,
    key: 'Summer trip',
    rows: ['Pack bags', 'Book flights'],
  },
  {
    name: 'Global',
    cue: 'global',
    x: 238,
    key: 'Due today',
    rows: ['Buy milk', 'Call Maya'],
  },
] as const;

export function GlobalAndLocalFilm({ reached }: FilmProps) {
  return (
    <Film>
      {INDEXES.map(({ name, cue, x, key, rows }) => (
        <Part key={name} at={[x, 104]} isShown isQuiet={!reached(cue)}>
          <Slab size={[146, 188]} fill="panel" />
          <Words at={[0, -72]} size={18}>
            {name}
          </Words>
          <Part at={[0, -38]}>
            <Slab size={[124, 32]} fill={COLOURS.group} says={key} />
          </Part>
          {rows.map((row, i) => (
            <Part key={row} at={[0, 6 + i * 40]}>
              <Slab size={[124, 32]} fill={COLOURS.task} says={row} />
            </Part>
          ))}
        </Part>
      ))}
      <Tick at={[300, 22]} isShown={reached('start')} />
      <Part at={[238, 210]} isShown={reached('start')}>
        <Words size={14}>Add it later</Words>
      </Part>
      <Part at={[82, 210]} isShown={reached('start')}>
        <Words size={14}>From the start</Words>
      </Part>
    </Film>
  );
}
