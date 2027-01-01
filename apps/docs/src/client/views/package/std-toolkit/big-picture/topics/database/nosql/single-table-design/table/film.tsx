import type { FilmProps } from '../../../../../../../../shared/big-picture/index.ts';
import {
  Film,
  Part,
  Slab,
  Spotlight,
  Words,
} from '../../../../../../../../shared/film/index.ts';

const COLOURS = {
  partition: 'clay',
  sort: 'ice',
  task: 'honey',
  project: 'leaf',
} as const;
const ROWS = [
  {
    name: 'Book flights',
    project: 'Summer trip',
    due: 'Friday',
    place: '1',
    dueAt: 2,
  },
  {
    name: 'Pack bags',
    project: 'Summer trip',
    due: 'Today',
    place: '2',
    dueAt: 0,
  },
  { name: 'Buy milk', project: 'Home', due: 'Today', place: '3', dueAt: 1 },
  { name: 'Fix door', project: 'Home', due: 'Friday', place: '4', dueAt: 3 },
] as const;

export function TableFilm({ reached }: FilmProps) {
  const hasKey = reached('key');
  const isIndexed = reached('index');
  const isGrouped = reached('group');
  const isByPlace = reached('place') && !reached('primary');
  const inGroup = isGrouped && !reached('primary');
  return (
    <Film>
      <Part at={[108, 14]} isShown={reached('primary') && !isIndexed}>
        <Words size={17}>Primary key</Words>
      </Part>
      <Part at={[108, 14]} isShown={isIndexed}>
        <Words size={17}>{reached('plain') ? 'Index 1' : 'Another key'}</Words>
      </Part>
      <Part at={[62, 38]} isShown={reached('partition')}>
        <Words size={14}>Partition</Words>
      </Part>
      <Part at={[160, 38]} isShown={reached('sort')}>
        <Words size={14}>Sort</Words>
      </Part>
      {ROWS.map(({ name, project, due, place, dueAt }, at) => {
        const row = isIndexed ? dueAt : at;
        const isOther = inGroup && at > 1;
        return (
          <Part
            key={name}
            at={[0, 66 + row * 32 + (isGrouped && row > 1 ? 8 : 0)]}
            isShown={reached('rows')}
            isQuiet={isOther}
            after={hasKey ? 0 : at * 0.08}
          >
            <Part at={[62, 0]} isShown={hasKey}>
              <Slab
                size={[100, 27]}
                fill={reached('partition') ? COLOURS.partition : 'panel'}
                says={isIndexed ? due : project}
                textSize={14}
              />
            </Part>
            <Part at={[160, 0]} isShown={hasKey}>
              <Slab
                size={[84, 27]}
                fill={reached('sort') ? COLOURS.sort : 'panel'}
                says={place}
                textSize={14}
              />
            </Part>
            <Part at={hasKey ? [259, 0] : [160, 0]}>
              <Slab
                size={[106, 27]}
                fill={COLOURS.task}
                says={name}
                textSize={14}
              />
            </Part>
          </Part>
        );
      })}
      <Part at={[259, 206]} isShown={reached('share')}>
        <Slab
          size={[106, 27]}
          fill={COLOURS.project}
          says="Paint house"
          textSize={14}
        />
      </Part>
      <Part at={[62, 206]} isShown={reached('share')}>
        <Slab
          size={[100, 27]}
          fill={COLOURS.partition}
          says="Ada"
          textSize={14}
        />
      </Part>
      <Part at={[160, 206]} isShown={reached('share')}>
        <Slab size={[84, 27]} fill={COLOURS.sort} says="5" textSize={14} />
      </Part>
      <Spotlight
        at={[160, 82]}
        size={isByPlace ? [84, 59] : [304, 59]}
        isShown={inGroup}
      />
    </Film>
  );
}
