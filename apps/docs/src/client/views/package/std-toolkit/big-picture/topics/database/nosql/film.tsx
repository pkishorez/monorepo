import type { FilmProps } from '../../../../../../shared/big-picture/index.ts';
import { Film, Part, Slab } from '../../../../../../shared/film/index.ts';

const OTHERS = [
  { name: 'Documents', x: 52 },
  { name: 'Graphs', x: 268 },
] as const;
const ROWS = [
  { name: 'Buy milk', fill: 'honey' },
  { name: 'Summer trip', fill: 'leaf' },
  { name: 'Dark theme', fill: 'sand' },
] as const;

export function NosqlFilm({ reached }: FilmProps) {
  const isPicked = reached('one');
  const isTable = reached('table');
  return (
    <Film>
      <Part at={[160, 144]} isShown={isTable}>
        <Slab size={[250, 140]} fill="panel" />
      </Part>
      {OTHERS.map(({ name, x }) => (
        <Part
          key={name}
          at={[x, 110]}
          isShown={!reached('dynamo')}
          isQuiet={isPicked}
        >
          <Slab size={[92, 52]} fill="panel" says={name} textSize={15} />
        </Part>
      ))}
      <Part at={reached('dynamo') ? [160, 36] : [160, 110]}>
        <Slab
          size={[108, 52]}
          fill={isPicked ? 'clay' : 'panel'}
          says={reached('dynamo') ? 'DynamoDB' : 'One table'}
          textSize={17}
        />
      </Part>
      {ROWS.map(({ name, fill }, i) => (
        <Part
          key={name}
          at={[160, 102 + i * 42]}
          isShown={isTable}
          after={0.15 + i * 0.1}
        >
          <Slab size={[222, 34]} fill={fill} says={name} />
        </Part>
      ))}
    </Film>
  );
}
