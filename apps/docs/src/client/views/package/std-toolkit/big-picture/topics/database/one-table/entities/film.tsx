import type { FilmProps } from '../../../../../../../shared/big-picture/index.ts';
import { Film, Part, Slab } from '../../../../../../../shared/film/index.ts';

const COLOURS = {
  unnamed: 'stone-soft',
  Task: 'clay',
  Project: 'sky',
  Settings: 'honey',
  right: 'leaf',
} as const;
const KINDS = [
  { name: 'Settings', cue: 'settings', x: 266, holds: ['Theme'], row: 'Dark' },
  { name: 'Project', cue: 'project', x: 160, holds: ['Name'], row: 'Home' },
  { name: 'Task', cue: 'task', x: 54, holds: ['Title', 'Done'], row: 'Milk' },
] as const;

export function EntitiesFilm({ reached }: FilmProps) {
  return (
    <Film>
      {KINDS.map(({ name, cue, x, holds, row }) => {
        const isNamed = reached(cue);
        return (
          <g key={name}>
            <Part
              at={[
                isNamed ? x : 160,
                reached('holds') ? 24 : isNamed ? 90 : 90,
              ]}
              isShown={reached('kind')}
            >
              <Slab
                size={[96, 40]}
                fill={isNamed ? COLOURS[name] : COLOURS.unnamed}
                {...(isNamed && { says: name })}
              />
            </Part>
            {holds.map((field, i) => (
              <Part
                key={field}
                at={[x, reached('holds') ? 62 + i * 28 : 40]}
                isShown={reached('holds')}
                after={i * 0.15}
              >
                <Slab
                  size={[96, 24]}
                  fill={`${COLOURS[name]}-soft`}
                  says={field}
                />
              </Part>
            ))}
            <Part at={[x, 152]} isShown={reached('checked')}>
              <Slab size={[96, 36]} fill="card" />
            </Part>
            <Part at={[x - 12, 152]} isShown={reached('checked')}>
              <Slab size={[60, 24]} fill="none" says={row} />
            </Part>
            <Part at={[x + 32, 152]} isShown={reached('checked')} after={0.6}>
              <circle r="10" fill={`var(--${COLOURS.right})`} />
              <path
                d="M-4.500 0.500L-1.500 3.500L4.500 -3.500"
                fill="none"
                stroke="var(--on-colour)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Part>
          </g>
        );
      })}
    </Film>
  );
}
