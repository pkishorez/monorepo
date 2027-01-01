import type { FilmProps } from '../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Slab,
  Words,
} from '../../../../../../../shared/film/index.ts';

const OPERATIONS = [
  { name: 'Get', cue: 'get' },
  { name: 'Set', cue: 'set' },
  { name: 'Update', cue: 'update' },
  { name: 'Reset', cue: 'reset' },
] as const;

export function SingleEntityFilm({ reached }: FilmProps) {
  const hasSchema = reached('schema');
  const hasNone = reached('none');
  const hasStart = reached('start');
  const isWorking = reached('get');
  const isReset = reached('reset');
  const isSet = reached('set') && !isReset;
  const isUpdated = reached('update') && !isReset;
  const last = OPERATIONS.findLast(({ cue }) => reached(cue));
  const isSplit = hasNone && !hasStart;
  const fields = [
    { name: 'Theme', value: isSet ? 'Dark' : 'Light' },
    { name: 'Text', value: isSet && !isUpdated ? 'Large' : 'Small' },
  ];
  const height = isWorking ? 200 : 276;
  const middle = isWorking ? 140 : 178;
  return (
    <Film>
      <Part at={[200, 20]}>
        <Words size={20}>Settings</Words>
      </Part>
      <Part at={[isSplit ? 102 : 200, 0]}>
        <Part at={[0, middle]}>
          <Slab size={[188, height]} fill="panel" />
        </Part>
        <Part at={[0, 60]} isShown={hasSchema}>
          <Words>{hasStart ? 'At the start' : 'Schema'}</Words>
        </Part>
        <Part at={[0, 60]} isShown={isWorking}>
          <Slab size={[140, 30]} fill="panel" says="Now" />
        </Part>
        {fields.map(({ name, value }, i) => (
          <Part key={name} at={[0, (isWorking ? 112 : 134) + i * 68]}>
            <Slab size={[164, 52]} fill="sand" />
            <Part at={[hasStart ? -70 : 0, 0]}>
              <Words
                align={hasStart ? 'start' : 'middle'}
                size={18}
                ink="var(--on-colour)"
              >
                {name}
              </Words>
            </Part>
            <Part at={[70, 0]} isShown={hasStart} after={0.3}>
              <Words align="end" size={18} ink="var(--on-colour)">
                {value}
              </Words>
            </Part>
          </Part>
        ))}
      </Part>
      <Part at={[298, 178]} isShown={isSplit}>
        <Slab
          size={[188, 276]}
          fill="none"
          isDashed
          edge="var(--muted-foreground)"
        />
        <Words at={[0, -118]}>Access patterns</Words>
        <Words at={[0, 0]} size={20} ink="var(--muted-foreground)">
          None
        </Words>
      </Part>
      {OPERATIONS.map(({ name, cue }, i) => (
        <Part key={name} at={[54 + i * 97.5, 284]} isShown={isWorking}>
          <Slab
            size={[89, 48]}
            fill={last?.cue === cue ? 'clay' : 'panel'}
            says={name}
            textSize={17}
          />
        </Part>
      ))}
    </Film>
  );
}
