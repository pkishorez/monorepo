import type { FilmProps } from '../../../../shared/big-picture/index.ts';
import {
  Cells,
  Drum,
  Film,
  Line,
  Part,
  Sheet,
  Slab,
  Spotlight,
  Words,
} from '../../../../shared/film/index.ts';

const COLOURS = { toolkit: 'clay', task: 'honey', day: 'ice' } as const;
const APP = 44;
const TOOLKIT = 160;
const DATABASE = 276;
const DATABASES = [
  { name: 'DynamoDB', cue: 'dynamo', x: 72 },
  { name: 'SQLite', cue: 'sqlite', x: 200 },
  { name: 'IndexedDB', cue: 'idb', x: 328 },
] as const;

export function StdToolkitFilm({ reached }: FilmProps) {
  const isMany = reached('dynamo');
  const isSaved = reached('save');
  const isFound = reached('find');
  const isNamed = reached('std');
  const task = (
    <Cells
      cells={[
        { says: 'Buy milk', width: 92, fill: COLOURS.task },
        {
          says: reached('change') ? 'Friday' : 'Today',
          width: 66,
          fill: COLOURS.day,
        },
      ]}
      height={36}
    />
  );
  return (
    <Film>
      <Line from={[200, 82]} to={[200, 130]} isShown={reached('talk')} />
      <Line
        from={[200, 190]}
        to={[200, 240]}
        isShown={reached('database') && !isMany}
      />
      <Part at={[200, APP]}>
        <Sheet size={[384, 72]} />
        <Words at={[-172, 0]} align="start" size={18}>
          Your app
        </Words>
      </Part>
      <Part at={[200, DATABASE]} isShown={reached('database') && !isMany}>
        <Drum size={[384, 84]} />
        <Words at={[-172, 8]} align="start" size={18}>
          Database
        </Words>
      </Part>
      {DATABASES.map(({ name, cue, x }) => (
        <g key={name}>
          <Line from={[x, 190]} to={[x, 240]} isShown={reached(cue)} />
          <Part at={[x, DATABASE]} isShown={reached(cue)}>
            <Drum size={[120, 84]} />
            <Words at={[0, 10]} size={17}>
              {name}
            </Words>
          </Part>
        </g>
      ))}
      <Part at={[200, TOOLKIT]}>
        <Slab size={[384, 60]} fill={COLOURS.toolkit} />
      </Part>
      <Part at={[200, TOOLKIT]} isShown={!isNamed}>
        <Words at={[-172, 0]} align="start" size={18} ink="var(--on-colour)">
          std-toolkit
        </Words>
      </Part>
      <Part at={[200, TOOLKIT]} isShown={isNamed} after={0.2}>
        <Words size={22} ink="var(--on-colour)">
          Single Table Design toolkit
        </Words>
      </Part>
      <Part at={[296, TOOLKIT]} isShown={reached('describe') && !isNamed}>
        <Slab size={[168, 38]} fill="card" says="Task: title, day" />
      </Part>
      <Part
        at={[296, isSaved ? DATABASE + 8 : APP]}
        isShown={reached('describe') && !isMany}
        after={isSaved ? 0 : 0.5}
      >
        {task}
      </Part>
      <Part at={[296, isFound ? APP : DATABASE + 8]} isShown={isFound}>
        {task}
      </Part>
      <Spotlight
        at={[200, APP]}
        size={[378, 66]}
        isShown={reached('same') && !isNamed}
      />
    </Film>
  );
}
