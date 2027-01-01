import type { FilmProps } from '../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Sheet,
  Slab,
  Spotlight,
} from '../../../../../../shared/film/index.ts';

const KINDS = [
  { name: 'Task', cue: 'task', fill: 'honey', x: 70, y: 139, height: 64 },
  { name: 'Project', cue: 'project', fill: 'leaf', x: 200, y: 217, height: 64 },
  {
    name: 'Settings',
    cue: 'settings',
    fill: 'sand',
    x: 330,
    y: 278,
    height: 30,
  },
] as const;
const ROWS = [
  { name: 'Book flights', kind: 0, own: 122 },
  { name: 'Trip', kind: 1, own: 200 },
  { name: 'Dark theme', kind: 2, own: 278 },
  { name: 'Buy milk', kind: 0, own: 156 },
  { name: 'Home', kind: 1, own: 234 },
] as const;
const SETTINGS = 2;

export function EntitiesFilm({ reached }: FilmProps) {
  const isShared = reached('share');
  const isOwn = reached('own');
  const isOnce = reached('once') && !reached('many');
  const isMany = reached('many');
  const isAside = (kind: number) =>
    (isOnce && kind !== SETTINGS) || (isMany && kind === SETTINGS);
  return (
    <Film>
      <Part at={[200, 192]} isShown={isShared}>
        <Sheet size={[384, 240]} title="One table" />
      </Part>
      {KINDS.map(({ name, cue, fill, x, y, height }, i) => (
        <g key={name}>
          <Part at={[x, isShared ? 36 : 150]} isQuiet={isAside(i)}>
            <Slab
              size={[120, 52]}
              fill={reached(cue) ? fill : 'panel'}
              says={reached(cue) ? name : ''}
              textSize={19}
            />
          </Part>
          <Part at={[76, y]} isShown={isOwn} isQuiet={isAside(i)} after={0.3}>
            <Slab size={[108, height]} fill="card" says={name} />
          </Part>
        </g>
      ))}
      {ROWS.map(({ name, kind, own }, i) => {
        const { x, fill } = KINDS[kind];
        return (
          <Part
            key={name}
            at={
              isShared
                ? [isOwn ? 258 : 200, isOwn ? own : 126 + i * 38]
                : [x, 150]
            }
            isShown={isShared}
            isQuiet={isAside(kind)}
            after={isOwn ? 0 : i * 0.08}
          >
            <Slab size={[232, 30]} fill={fill} says={name} />
          </Part>
        );
      })}
      <Spotlight at={[198, 278]} size={[352, 30]} isShown={isOnce} />
    </Film>
  );
}
