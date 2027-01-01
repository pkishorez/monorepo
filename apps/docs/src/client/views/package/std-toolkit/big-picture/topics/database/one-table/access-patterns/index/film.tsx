import type { FilmProps } from '../../../../../../../../shared/big-picture/index.ts';
import {
  type Fill,
  Film,
  Part,
  Slab,
  Words,
} from '../../../../../../../../shared/film/index.ts';

const COLOURS = {
  row: 'stone-soft',
  index: 'leaf-soft',
  moved: 'clay',
} as const;
const TASKS = 80;
const INDEX = 240;
const ROWS = [
  { name: 'Milk', day: 'Tue', next: 'Tue', place: 1, after: 0 },
  { name: 'Door', day: 'Mon', next: 'Fri', place: 0, after: 3 },
  { name: 'Plan', day: 'Thu', next: 'Thu', place: 3, after: 2 },
  { name: 'Room', day: 'Wed', next: 'Wed', place: 2, after: 1 },
] as const;
const rowAt = (place: number) => 54 + place * 35;

function Row({
  name,
  day,
  fill,
}: {
  readonly name: string;
  readonly day: string;
  readonly fill: Fill;
}) {
  const ink = fill === COLOURS.moved ? 'var(--on-colour)' : 'var(--foreground)';
  return (
    <>
      <Slab size={[136, 29]} fill={fill} />
      <Words at={[-56, 0]} align="start" ink={ink}>
        {name}
      </Words>
      <Words at={[56, 0]} align="end" ink={ink}>
        {day}
      </Words>
    </>
  );
}

export function IndexFilm({ reached }: FilmProps) {
  const hasChanged = reached('changes');
  const hasMoved = reached('place');
  return (
    <Film>
      <Words at={[TASKS, 16]}>Tasks</Words>
      <Part at={[INDEX, 16]} isShown={reached('ready')}>
        <Words>Index, by day</Words>
      </Part>
      {ROWS.map(({ name, day, next, place, after }, i) => (
        <Part
          key={name}
          at={
            reached('ready')
              ? [INDEX, rowAt(hasMoved ? after : place)]
              : [TASKS, rowAt(i)]
          }
          isShown={reached('ready')}
        >
          <Row
            name={name}
            day={hasMoved ? next : day}
            fill={hasMoved && day !== next ? COLOURS.moved : COLOURS.index}
          />
        </Part>
      ))}
      {ROWS.map(({ name, day, next }, i) => (
        <Part key={name} at={[TASKS, rowAt(i)]}>
          <Row
            name={name}
            day={hasChanged ? next : day}
            fill={hasChanged && day !== next ? COLOURS.moved : COLOURS.row}
          />
        </Part>
      ))}
    </Film>
  );
}
