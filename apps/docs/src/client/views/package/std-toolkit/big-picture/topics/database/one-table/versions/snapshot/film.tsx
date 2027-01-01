import type { FilmProps } from '../../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Slab,
  Words,
} from '../../../../../../../../shared/film/index.ts';

const COLOURS = { shipped: 'sky', wrong: 'rose-soft' } as const;
const YOURS = 82;
const KEPT = 238;

export function SnapshotFilm({ reached }: FilmProps) {
  const isWrong = reached('mistake');
  const isRefused = reached('refused');
  return (
    <Film>
      <Part
        at={[reached('remembers') ? KEPT : YOURS, 66]}
        isShown={reached('remembers')}
      >
        <Slab size={[132, 116]} fill="stone-soft" />
        <Words at={[0, -38]}>Snapshot</Words>
        <Slab size={[108, 28]} fill={COLOURS.shipped} says="Title" />
        <g transform="translate(0 35)">
          <Slab size={[108, 28]} fill={COLOURS.shipped} says="Done" />
        </g>
      </Part>
      <Part at={[YOURS, 66]}>
        <Slab size={[132, 116]} fill="card" />
        <Words at={[0, -38]}>Version 1</Words>
        <Slab
          size={[108, 28]}
          fill={isWrong ? COLOURS.wrong : COLOURS.shipped}
          edge={isWrong ? 'var(--rose)' : 'transparent'}
        />
        <g transform="translate(0 35)">
          <Slab size={[108, 28]} fill={COLOURS.shipped} says="Done" />
        </g>
      </Part>
      <Part at={[YOURS, 66]} isShown={!isWrong}>
        <Words ink="var(--on-colour)">Title</Words>
      </Part>
      <Part at={[YOURS, 66]} isShown={isWrong}>
        <Words>Name</Words>
      </Part>
      <Part at={[160, isRefused ? 156 : 140]} isShown={isRefused}>
        <Slab size={[120, 34]} fill={COLOURS.wrong} edge="var(--rose)" />
        <Words ink="var(--rose)">Refused</Words>
      </Part>
    </Film>
  );
}
