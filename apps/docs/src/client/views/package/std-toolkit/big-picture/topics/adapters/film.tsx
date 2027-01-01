import type { FilmProps } from '../../../../../shared/big-picture/index.ts';
import {
  Film,
  Line,
  Part,
  Slab,
  Spotlight,
} from '../../../../../shared/film/index.ts';

const DATABASES = [
  { name: 'DynamoDB', cue: 'dynamo', x: 88, y: 128 },
  { name: 'SQLite', cue: 'sqlite', x: 232, y: 128 },
  { name: 'D1', cue: 'd1', x: 88, y: 180 },
  { name: 'IndexedDB', cue: 'idb', x: 232, y: 180 },
] as const;

export function AdaptersFilm({ reached }: FilmProps) {
  return (
    <Film>
      <Line from={[160, 66]} to={[160, 92]} isShown={reached('connects')} />
      <Part at={[160, 154]} isShown={reached('connects')}>
        <Slab size={[304, 124]} fill="panel" />
      </Part>
      <Part at={[160, 40]}>
        <Slab size={[200, 52]} fill="leaf" says="Your table" textSize={19} />
      </Part>
      {DATABASES.map(({ name, cue, x, y }) => (
        <Part key={name} at={[x, y]} isShown={reached('connects')}>
          <Slab
            size={[132, 42]}
            fill={reached(cue) ? 'clay' : 'card'}
            says={name}
            textSize={17}
          />
        </Part>
      ))}
      <Spotlight at={[160, 40]} size={[200, 52]} isShown={reached('once')} />
    </Film>
  );
}
