import type { FilmProps } from '../../../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Slab,
  Tick,
} from '../../../../../../../../../shared/film/index.ts';

const ACTIONS = [
  { name: 'Get', cue: 'get' },
  { name: 'Set', cue: 'set' },
  { name: 'Update', cue: 'update' },
  { name: 'Reset', cue: 'reset' },
] as const;

export function SingleEntityFilm({ reached }: FilmProps) {
  const hasActions = reached('get');
  return (
    <Film>
      <Part at={[160, hasActions ? 60 : reached('name') ? 72 : 110]}>
        <Slab size={[224, 64]} fill="sand" says="Settings" textSize={22} />
      </Part>
      <Part
        at={[160, 152]}
        isShown={reached('name') && !hasActions}
        isQuiet={reached('index')}
      >
        <Slab
          size={[224, 44]}
          fill="panel"
          says="Key: Settings"
          textSize={17}
        />
      </Part>
      {ACTIONS.map(({ name, cue }, i) => (
        <Part
          key={name}
          at={[43 + i * 78, 156]}
          isShown={hasActions}
          after={reached('done') ? 0 : i * 0.06}
        >
          <Slab
            size={[70, 46]}
            fill={reached(cue) ? 'clay' : 'panel'}
            says={name}
          />
        </Part>
      ))}
      <Tick at={[268, 34]} isShown={reached('done')} />
    </Film>
  );
}
