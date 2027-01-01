import type { FilmProps } from '../../../../../shared/big-picture/index.ts';
import {
  Drum,
  Film,
  Line,
  Part,
  Slab,
  Spotlight,
  Words,
} from '../../../../../shared/film/index.ts';

const DATABASES = [
  { name: 'DynamoDB', cue: 'dynamo', x: 52 },
  { name: 'SQLite', cue: 'sqlite', x: 151 },
  { name: 'D1', cue: 'd1', x: 249 },
  { name: 'IndexedDB', cue: 'idb', x: 348 },
] as const;

export function AdaptersFilm({ reached }: FilmProps) {
  const isConnected = reached('connects');
  const last = DATABASES.findLast(({ cue }) => reached(cue));
  const isAll = reached('once');
  const isSql = reached('more') && !isAll;
  const isNow = (name: string) =>
    isAll || (isSql ? name === 'SQLite' || name === 'D1' : name === last?.name);
  const x = last && !isAll && !isSql ? last.x : 200;
  return (
    <Film>
      {DATABASES.map((one) => (
        <Line
          key={one.name}
          from={[one.x, 174]}
          to={[one.x, 222]}
          isShown={isNow(one.name)}
        />
      ))}
      <Line
        from={[200, 226]}
        to={[200, 174]}
        isShown={isConnected && last === undefined}
      />
      <Part at={[200, 52]}>
        <Slab
          size={[384, 84]}
          fill="leaf"
          says="Your app and its table"
          textSize={21}
        />
      </Part>
      <Part at={[200, 250]} isShown={last === undefined}>
        <Drum size={[200, 90]} />
        <Words at={[0, 8]} size={19}>
          {reached('which') ? 'Which one?' : 'Database'}
        </Words>
      </Part>
      {DATABASES.map(({ name, x: at }, i) => (
        <Part
          key={name}
          at={last ? [at, 256] : [200, 250]}
          isShown={last !== undefined}
          isQuiet={!isNow(name)}
          after={i * 0.05}
        >
          <Drum size={[94, 84]} />
          <Words at={[0, 8]} size={15}>
            {name}
          </Words>
        </Part>
      ))}
      <Part at={[x, 142]} isShown={isConnected}>
        <Slab
          size={[isAll ? 384 : isSql ? 192 : 90, 56]}
          fill="clay"
          says={isAll ? 'Adapters' : 'Adapter'}
          textSize={18}
        />
      </Part>
      <Spotlight at={[200, 52]} size={[374, 74]} isShown={isAll} />
    </Film>
  );
}
