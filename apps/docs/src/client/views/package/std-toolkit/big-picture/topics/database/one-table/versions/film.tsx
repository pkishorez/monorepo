import type { FilmProps } from '../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Slab,
  Words,
} from '../../../../../../../shared/film/index.ts';

const COLOURS = { old: 'sky', new: 'clay' } as const;
const OLD = 82;
const NEW = 238;
const ROWS = [
  { name: 'Buy milk', y: 132 },
  { name: 'Fix door', y: 163 },
] as const;

export function VersionsFilm({ reached }: FilmProps) {
  const isNewShape = reached('shape');
  const old = reached('new') ? OLD : 160;
  return (
    <Film>
      <Part at={[reached('new') ? NEW : 160, 50]} isShown={reached('new')}>
        <Slab size={[130, 92]} fill="card" />
        <Words at={[0, -28]}>Version 2</Words>
        <g transform="translate(0 -2)">
          <Slab size={[108, 22]} fill={`${COLOURS.old}-soft`} says="Title" />
        </g>
        <g transform="translate(0 25)">
          <Slab size={[108, 22]} fill={COLOURS.new} says="Due date" />
        </g>
      </Part>
      <Part at={[old, 50]}>
        <Slab
          size={[130, 92]}
          fill="card"
          {...(reached('old') &&
            !reached('read') && { edge: 'var(--foreground)' })}
        />
        <g transform="translate(0 -2)">
          <Slab size={[108, 22]} fill={`${COLOURS.old}-soft`} says="Title" />
        </g>
      </Part>
      <Part at={[old, 22]} isShown={!reached('versions')}>
        <Words>Task</Words>
      </Part>
      <Part at={[old, 22]} isShown={reached('versions')}>
        <Words>Version 1</Words>
      </Part>
      {ROWS.map(({ name, y }, i) => (
        <Part
          key={name}
          at={[OLD, y]}
          isShown={reached('rows')}
          after={i * 0.15}
        >
          <Slab size={[130, 26]} fill={COLOURS.old} says={name} />
        </Part>
      ))}
      <Part at={[NEW, isNewShape ? 163 : 132]} isShown={isNewShape}>
        <Slab
          size={[130, 26]}
          fill={`${COLOURS.new}-soft`}
          says="No due date"
        />
      </Part>
      <Part at={[reached('read') ? NEW : OLD, 132]} isShown={reached('read')}>
        <Slab
          size={[130, 26]}
          fill={isNewShape ? COLOURS.new : COLOURS.old}
          says="Buy milk"
        />
      </Part>
    </Film>
  );
}
