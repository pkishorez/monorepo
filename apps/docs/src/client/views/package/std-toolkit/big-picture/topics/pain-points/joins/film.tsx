import type { FilmProps } from '../../../../../../shared/big-picture/index.ts';
import {
  Ask,
  Film,
  Line,
  Part,
  Sheet,
  Slab,
  Spotlight,
} from '../../../../../../shared/film/index.ts';

const ROWS = [
  { name: 'Trip', fill: 'leaf', table: 0, y: 216, cue: 'project' },
  { name: 'Book flights', fill: 'honey', table: 1, y: 216, cue: 'tasks' },
  { name: 'Pack bags', fill: 'honey', table: 1, y: 264, cue: 'tasks' },
  { name: 'Ada', fill: 'clay', table: 2, y: 216, cue: 'three' },
] as const;
const IN_APP = [
  { x: 52, width: 72 },
  { x: 146, width: 104 },
  { x: 252, width: 96 },
  { x: 340, width: 68 },
] as const;
const TABLES = ['Projects', 'Tasks', 'People'] as const;
const APP = 62;

export function JoinsFilm({ reached }: FilmProps) {
  const hasThree = reached('three');
  const isSql = reached('sql') && !reached('two');
  const isCounting = reached('totals') && !reached('sync');
  const isTwo = reached('two') && !isCounting && !reached('sync');
  const isSynced = reached('sync');
  const isJoined =
    (reached('joined') && !reached('two')) || reached('together');
  const x = (table: number) =>
    hasThree ? 70 + table * 130 : ([102, 298, 330][table] ?? 0);
  const isInApp = (i: number) => {
    if (isCounting) return reached('counts') && ROWS[i]?.table === 1;
    return isJoined && (hasThree || i < 3);
  };
  return (
    <Film>
      <Part at={[200, 50]}>
        <Sheet
          size={[392, 88]}
          title={
            reached('tanstack')
              ? 'TanStack DB'
              : isSynced
                ? 'In the browser'
                : 'Your app'
          }
        />
      </Part>
      {TABLES.map((name, i) => (
        <Part
          key={name}
          at={[x(i), 236]}
          isShown={i < 2 || hasThree}
          isQuiet={isCounting && i !== 1}
        >
          <Sheet size={[124, 156]} title={name} />
        </Part>
      ))}
      <Line from={[170, 216]} to={[230, 216]} isShown={isSql} />
      {ROWS.map(({ name, fill, table, y, cue }, i) => {
        const place = IN_APP[i] ?? IN_APP[0];
        const isIn = isInApp(i);
        const shift = isCounting ? -6 : hasThree ? 5 : 42;
        return (
          <g key={name}>
            <Part
              at={[place.x + shift, APP]}
              isShown={reached(cue) && !isCounting && !isIn}
            >
              <Slab
                size={[place.width, 38]}
                fill="none"
                isDashed
                edge="var(--muted-foreground)"
              />
            </Part>
            <Part
              at={[x(table), y]}
              isShown={table < 2 || hasThree}
              isQuiet={isCounting && table !== 1}
            >
              <Slab size={[104, 38]} fill={fill} says={name} />
            </Part>
            <Part
              at={isIn ? [place.x + shift, APP] : [x(table), y]}
              isShown={isIn}
              after={isIn ? i * 0.08 : 0}
            >
              <Slab size={[place.width, 38]} fill={fill} says={name} />
            </Part>
          </g>
        );
      })}
      <Part at={[344, APP]} isShown={isCounting}>
        <Slab
          size={[76, 38]}
          fill="plum"
          says={reached('counts') ? '2 tasks' : '?'}
        />
      </Part>
      <Part at={[200, 122]} isShown={isSql}>
        <Ask says="One query" width={120} />
      </Part>
      {['The project?', 'Its tasks?', 'Its people?'].map((says, i) => (
        <Part
          key={says}
          at={[x(i), 122]}
          isShown={isTwo && (i < 2 || hasThree)}
          after={i * 0.12}
        >
          <Ask says={says} width={120} />
        </Part>
      ))}
      <Part at={[200, 122]} isShown={isCounting}>
        <Ask says="All tasks?" width={120} />
      </Part>
      <Part at={[200, 126]} isShown={isSynced}>
        <Slab size={[392, 40]} fill="stone" says="Sync engine" textSize={18} />
      </Part>
      <Spotlight
        at={[200, APP]}
        size={[358, 38]}
        isShown={reached('tanstack')}
      />
    </Film>
  );
}
