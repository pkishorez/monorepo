import type { FilmProps } from '../../../../../../shared/big-picture/index.ts';
import {
  Ask,
  Cross,
  Film,
  Line,
  Part,
  Shake,
  Sheet,
  Slab,
  Spotlight,
  Words,
} from '../../../../../../shared/film/index.ts';

const COLOURS = {
  project: 'leaf',
  id: 'sand',
  title: 'honey',
  day: 'ice',
} as const;
const TASKS = [
  {
    id: '1',
    title: 'Book flights',
    project: 'Trip',
    day: 'Today',
    byProject: 0,
    byDay: 0,
  },
  {
    id: '2',
    title: 'Fix door',
    project: 'Home',
    day: 'Friday',
    byProject: 2,
    byDay: 2,
  },
  {
    id: '3',
    title: 'Pack bags',
    project: 'Trip',
    day: 'Friday',
    byProject: 1,
    byDay: 3,
  },
  {
    id: '4',
    title: 'Buy milk',
    project: 'Home',
    day: 'Today',
    byProject: 3,
    byDay: 1,
  },
] as const;
const row = (place: number) => 102 + place * 50 + (place > 1 ? 16 : 0);

export function TableFilm({ reached }: FilmProps) {
  const hasIndex = reached('index');
  const isGrouped = reached('group');
  const isPrimary = reached('primary');
  const isFound = reached('found') && !reached('today');
  const isSpread = reached('spread') && !reached('secondary');
  const isFailed = reached('fails') && !reached('secondary');
  const hasTwo = reached('secondary');
  const isRegrouped = reached('regrouped');
  const isBeside = reached('beside') && !reached('gsi');
  return (
    <Film>
      <Part at={[200, 192]} isShown={!hasTwo}>
        <Sheet size={[392, 244]} />
      </Part>
      <Part at={[hasTwo ? 102 : 200, 192]} isShown={hasTwo} isQuiet={isBeside}>
        <Sheet size={[192, 244]} />
      </Part>
      <Part at={[hasTwo ? 298 : 102, 192]} isShown={hasTwo}>
        <Sheet size={[192, 244]} />
      </Part>
      <Part at={[86, 192]} isShown={hasIndex && !isFound && !hasTwo}>
        <Slab
          size={[152, 232]}
          fill="none"
          isDashed={!isPrimary}
          edge="var(--muted-foreground)"
        />
      </Part>
      <Part at={[hasTwo ? 102 : 86, 24]} isShown={hasIndex} isQuiet={isBeside}>
        <Words size={17}>{isPrimary ? 'Primary index' : 'Index'}</Words>
      </Part>
      <Part
        at={[hasTwo ? 36 : 56, 54]}
        isShown={reached('partition')}
        isQuiet={isBeside}
      >
        <Words size={14}>{hasTwo ? 'Partition' : 'Partition key'}</Words>
      </Part>
      <Part
        at={[hasTwo ? 90 : 140, 54]}
        isShown={reached('sort')}
        isQuiet={isBeside}
      >
        <Words size={14}>{hasTwo ? 'Sort' : 'Sort key'}</Words>
      </Part>
      {TASKS.map(({ id, title, project, day, byProject, byDay }, i) => {
        const y = isGrouped ? row(byProject) : 108 + i * 56;
        const isOther =
          (isFound && project !== 'Trip') ||
          (isSpread && day !== 'Today') ||
          isBeside;
        const at = (x: number) => [x, y] as const;
        return (
          <g key={id}>
            <Part
              at={at(hasTwo ? 83 : isGrouped ? 132 : hasIndex ? 190 : 42)}
              isQuiet={isOther}
            >
              <Slab
                size={[hasTwo ? 26 : 46, 38]}
                fill={reached('place') ? COLOURS.id : 'card'}
                says={id}
              />
            </Part>
            <Part
              at={at(hasTwo ? 146 : isGrouped ? 228 : hasIndex ? 275 : 132)}
              isQuiet={isOther}
            >
              <Slab
                size={[hasTwo ? 92 : 112, 38]}
                fill={COLOURS.title}
                says={title}
                textSize={hasTwo ? 14 : 16}
              />
            </Part>
            <Part
              at={at(hasTwo ? 235 : isGrouped ? 330 : 344)}
              isShown={!hasTwo && (!hasIndex || isGrouped)}
              isQuiet={isOther}
            >
              <Slab size={[76, 38]} fill={COLOURS.day} says={day} />
            </Part>
            <Part
              at={at(hasTwo ? 39 : isGrouped ? 58 : hasIndex ? 363 : 244)}
              isQuiet={isOther}
            >
              <Slab
                size={[hasTwo ? 54 : hasIndex && !isGrouped ? 50 : 80, 38]}
                fill={COLOURS.project}
                says={project}
                textSize={hasTwo || (hasIndex && !isGrouped) ? 14 : 16}
              />
            </Part>
            <Part
              at={
                hasTwo
                  ? [298, row(isRegrouped ? byDay : byProject)]
                  : [102, row(byProject)]
              }
              isShown={hasTwo}
              isQuiet={isBeside && day !== 'Today'}
            >
              <Part at={[-63, 0]} isShown={isRegrouped}>
                <Slab
                  size={[54, 38]}
                  fill={COLOURS.day}
                  says={day}
                  textSize={14}
                />
              </Part>
              <Part at={[-19, 0]}>
                <Slab size={[26, 38]} fill={COLOURS.id} says={id} />
              </Part>
              <Part at={[44, 0]}>
                <Slab
                  size={[92, 38]}
                  fill={COLOURS.title}
                  says={title}
                  textSize={14}
                />
              </Part>
            </Part>
          </g>
        );
      })}
      <Line
        from={[16, 185]}
        to={[384, 185]}
        isShown={isGrouped && !reached('ask')}
      />
      <Part at={[298, 24]} isShown={hasTwo && !isBeside}>
        <Words size={17}>{reached('gsi') ? 'GSI1' : 'Secondary index'}</Words>
      </Part>
      <Part at={[232, 54]} isShown={isRegrouped && !isBeside}>
        <Words size={14}>Partition</Words>
      </Part>
      <Part at={[286, 54]} isShown={isRegrouped && !isBeside}>
        <Words size={14}>Sort</Words>
      </Part>
      <Part at={[292, 32]} isShown={reached('ask') && !reached('today')}>
        <Ask says="Tasks in Trip?" width={160} />
      </Part>
      <Part
        at={[hasTwo ? 298 : 292, 32]}
        isShown={(reached('today') && !hasTwo) || isBeside}
      >
        <Shake when={isFailed}>
          <Ask says="Due today?" width={140} />
        </Shake>
      </Part>
      <Cross at={[362, 16]} isShown={isFailed} />
      <Spotlight at={[193, 127]} size={[350, 88]} isShown={isFound} />
      <Spotlight at={[298, 127]} size={[180, 88]} isShown={isBeside} />
      <Spotlight
        at={[298, 24]}
        size={[64, 26]}
        isShown={reached('gsi') && !reached('all')}
      />
    </Film>
  );
}
