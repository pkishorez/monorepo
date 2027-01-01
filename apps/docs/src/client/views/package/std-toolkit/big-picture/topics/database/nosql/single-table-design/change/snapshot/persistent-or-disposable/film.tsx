import type { FilmProps } from '../../../../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Slab,
  Words,
} from '../../../../../../../../../../shared/film/index.ts';

const ROWS = ['Buy milk', 'Book flights', 'Pack bags'] as const;
const TABLES = [
  {
    name: 'Persistent',
    cue: 'persistent',
    end: 'refused',
    says: 'Rows are kept',
    x: 82,
  },
  {
    name: 'Disposable',
    cue: 'disposable',
    end: 'emptied',
    says: 'Filled again',
    x: 238,
  },
] as const;

export function PersistentOrDisposableFilm({ reached }: FilmProps) {
  return (
    <Film>
      {TABLES.map(({ name, cue, end, says, x }) => (
        <Part key={name} at={[x, 92]} isQuiet={!reached(cue)}>
          <Slab size={[146, 172]} fill="panel" />
          <Words at={[0, -64]} size={17}>
            {name}
          </Words>
          {ROWS.map((row, i) => (
            <Part
              key={row}
              at={[0, -26 + i * 42]}
              isShown={cue !== 'disposable' || !reached(end)}
              after={i * 0.08}
            >
              <Slab size={[122, 34]} fill="honey" says={row} />
            </Part>
          ))}
          <Part at={[0, 106]} isShown={reached(end)}>
            <Words size={16}>{says}</Words>
          </Part>
        </Part>
      ))}
    </Film>
  );
}
