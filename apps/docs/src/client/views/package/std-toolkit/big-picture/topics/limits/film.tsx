import type { FilmProps } from '../../../../../shared/big-picture/index.ts';
import { Film, Part, Slab, Words } from '../../../../../shared/film/index.ts';

const MISSING = [
  { name: 'Foreign keys', cue: 'foreign', instead: 'You check it' },
  { name: 'Joins', cue: 'joins', instead: 'You combine it' },
  { name: 'Analytics', cue: 'analytics', instead: 'Another tool' },
] as const;

export function LimitsFilm({ reached }: FilmProps) {
  const isApps = reached('apps');
  return (
    <Film>
      {MISSING.map(({ name, cue, instead }, i) => (
        <Part key={name} at={[160, 30 + i * 48]} isQuiet={isApps}>
          <Part at={[-80, 0]}>
            <Slab
              size={[140, 40]}
              fill={reached(cue) ? 'stone' : 'panel'}
              says={name}
              textSize={17}
            />
          </Part>
          <Part at={[reached(cue) ? 76 : 56, 0]} isShown={reached(cue)}>
            <Words size={16}>{instead}</Words>
          </Part>
        </Part>
      ))}
      <Part at={[82, 186]} isShown={isApps}>
        <Slab size={[140, 48]} fill="leaf" says="Apps" textSize={19} />
      </Part>
      <Part at={[238, 186]} isShown={reached('sync')}>
        <Slab size={[140, 48]} fill="leaf" says="Sync" textSize={19} />
      </Part>
    </Film>
  );
}
