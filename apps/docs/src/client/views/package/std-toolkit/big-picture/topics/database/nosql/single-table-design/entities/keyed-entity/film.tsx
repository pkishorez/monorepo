import type { FilmProps } from '../../../../../../../../../shared/big-picture/index.ts';
import {
  Ask,
  Film,
  Part,
  Sheet,
  Slab,
  Spotlight,
  Words,
} from '../../../../../../../../../shared/film/index.ts';

const COLOURS = { title: 'honey', project: 'leaf', day: 'ice' } as const;
const IDS = ['Book flights', 'Pack bags', 'Buy milk'] as const;
const FIELDS = [
  { name: 'Title', fill: COLOURS.title },
  { name: 'Project', fill: COLOURS.project },
  { name: 'Day', fill: COLOURS.day },
] as const;
const PATTERNS = [
  {
    cue: 'project',
    asks: 'In one project?',
    field: 'Project',
    fill: COLOURS.project,
    from: 192,
    key: 'Primary key',
    keyCue: 'primary',
    x: 102,
    rows: [
      ['Trip', 'Book flights'],
      ['Trip', 'Pack bags'],
      ['Home', 'Buy milk'],
      ['Home', 'Call Maya'],
    ],
    together: 247,
  },
  {
    cue: 'due',
    asks: 'Due today?',
    field: 'Day',
    fill: COLOURS.day,
    from: 248,
    key: 'Index 1',
    keyCue: 'index',
    x: 298,
    rows: [
      ['Friday', 'Book flights'],
      ['Today', 'Pack bags'],
      ['Today', 'Buy milk'],
      ['Today', 'Call Maya'],
    ],
    together: 224,
  },
] as const;
const NEW_TASK = 'Call Maya';
const row = (i: number) => 132 + i * 46;

export function KeyedEntityFilm({ reached }: FilmProps) {
  const hasIds = reached('id');
  const hasFields = reached('hold');
  const isAsking = reached('find');
  const isGrouped = reached('group');
  const isSaving = reached('save');
  const isInBoth = reached('both');
  const isTogether = reached('together');
  return (
    <Film>
      {IDS.map((name, i) => (
        <Part
          key={name}
          at={[200, 80 + i * 76]}
          isShown={!hasFields}
          after={i * 0.08}
        >
          <Part at={[hasIds ? 30 : 0, 0]}>
            <Slab
              size={[260, 58]}
              fill={COLOURS.title}
              says={name}
              textSize={20}
            />
          </Part>
          <Part at={[-140, 0]} isShown={hasIds} after={i * 0.1}>
            <Slab
              size={[60, 58]}
              fill="panel"
              says={`${i + 1}`}
              textSize={20}
            />
          </Part>
        </Part>
      ))}
      <Part
        at={[isAsking ? 82 : 200, 170]}
        isShown={hasFields && !isSaving}
        after={isSaving ? 0 : 0.2}
      >
        <Sheet size={[148, 252]} title="Task" />
        {FIELDS.map(({ name, fill }, i) => (
          <Part key={name} at={[0, -34 + i * 56]}>
            <Slab size={[124, 46]} fill={fill} says={name} textSize={18} />
          </Part>
        ))}
      </Part>
      {PATTERNS.map(
        (
          { cue, asks, field, fill, from, key, keyCue, x, rows, together },
          at,
        ) => (
          <g key={cue}>
            <Part at={[x, 196]} isShown={isSaving} after={0.2}>
              <Sheet size={[192, 240]} title={key} />
            </Part>
            {rows.map(([group, title], i) => {
              const isNew = title === NEW_TASK;
              return (
                <Part
                  key={title}
                  at={isNew && !isInBoth ? [200, 38] : [x, row(i)]}
                  isShown={isNew ? isInBoth : isSaving}
                  isQuiet={
                    isTogether && group !== (at === 0 ? 'Home' : 'Today')
                  }
                  after={isNew ? 0 : 0.3}
                >
                  <Part at={[-57, 0]}>
                    <Slab
                      size={[62, 36]}
                      fill={fill}
                      says={group}
                      textSize={15}
                    />
                  </Part>
                  <Part at={[34, 0]}>
                    <Slab
                      size={[112, 36]}
                      fill={COLOURS.title}
                      says={title}
                      textSize={15}
                    />
                  </Part>
                </Part>
              );
            })}
            <Part
              at={[282, 74 + at * 142]}
              isShown={isAsking && !isSaving}
              after={isSaving ? 0 : 0.4 + at * 0.1}
            >
              <Sheet size={[224, 128]} />
              <Part at={[0, -32]}>
                <Slab
                  size={[200, 44]}
                  fill={reached('pattern') ? 'plum' : 'card'}
                  says={reached(cue) ? asks : '?'}
                  textSize={18}
                />
              </Part>
              <Part at={[48, 28]} isShown={reached(keyCue)}>
                <Words size={17}>{key}</Words>
              </Part>
            </Part>
            <Part
              at={isGrouped ? [228, 102 + at * 142] : [82, from]}
              isShown={isGrouped && !isSaving}
            >
              <Slab size={[92, 42]} fill={fill} says={field} textSize={17} />
            </Part>
            <Spotlight
              at={[x, together]}
              size={[176, at === 0 ? 82 : 128]}
              isShown={isTogether}
            />
          </g>
        ),
      )}
      <Part at={[200, 38]} isShown={isSaving && !isInBoth} after={0.3}>
        <Slab
          size={[150, 44]}
          fill={COLOURS.title}
          says={NEW_TASK}
          textSize={18}
        />
      </Part>
      <Part at={[102, 36]} isShown={isTogether}>
        <Ask says="Tasks in Home?" width={156} />
      </Part>
      <Part at={[298, 36]} isShown={isTogether}>
        <Ask says="Due today?" width={156} />
      </Part>
    </Film>
  );
}
