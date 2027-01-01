import type { FilmProps } from '../../../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Sheet,
  Slab,
  Tick,
  Words,
} from '../../../../../../../../../shared/film/index.ts';

const OPERATIONS = [
  { name: 'Get', cue: 'get' },
  { name: 'Set', cue: 'set' },
  { name: 'Update', cue: 'update' },
  { name: 'Reset', cue: 'reset' },
] as const;

export function SingleEntityFilm({ reached }: FilmProps) {
  const isSet = reached('set') && !reached('reset');
  const isUpdated = reached('update') && !reached('reset');
  const last = OPERATIONS.findLast(({ cue }) => reached(cue));
  const hasKey = reached('name');
  const fields = [
    { name: 'Theme', value: isSet ? 'Dark' : 'Light' },
    { name: 'Text', value: isSet && !isUpdated ? 'Large' : 'Small' },
  ];
  return (
    <Film>
      <Part at={[hasKey ? 268 : 200, 136]}>
        <Sheet size={[224, 172]} title="Settings" />
        {fields.map(({ name, value }, i) => (
          <Part key={name} at={[0, -14 + i * 58]}>
            <Slab size={[200, 48]} fill="sand" />
            <Words at={[-86, 0]} align="start" ink="var(--on-colour)">
              {name}
            </Words>
            <Words at={[86, 0]} align="end" size={18} ink="var(--on-colour)">
              {value}
            </Words>
          </Part>
        ))}
      </Part>
      <Part at={[200, 24]} isShown={reached('one') && !hasKey}>
        <Words size={18}>Only one row</Words>
      </Part>
      <Part at={[76, 60]} isShown={hasKey}>
        <Words size={17}>Primary key</Words>
      </Part>
      <Part at={[76, 108]} isShown={hasKey}>
        <Slab size={[132, 52]} fill="clay" says="Settings" textSize={18} />
      </Part>
      <Part
        at={[76, 186]}
        isShown={reached('index')}
        isQuiet={last !== undefined}
      >
        <Slab
          size={[132, 52]}
          fill="none"
          isDashed
          edge="var(--muted-foreground)"
          says="No index"
          textSize={17}
        />
      </Part>
      {OPERATIONS.map(({ name, cue }, i) => (
        <Part key={name} at={[54 + i * 97.5, 276]} isShown={reached('get')}>
          <Slab
            size={[89, 48]}
            fill={last?.cue === cue && !reached('done') ? 'clay' : 'panel'}
            says={name}
            textSize={17}
          />
        </Part>
      ))}
      <Tick at={[376, 54]} isShown={reached('done')} />
    </Film>
  );
}
