import type { FilmProps } from '../../../../../../../../shared/big-picture/index.ts';
import {
  Ask,
  Film,
  Line,
  Part,
  Sheet,
  Slab,
  Spotlight,
  Words,
} from '../../../../../../../../shared/film/index.ts';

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
    day: 'Friday',
    grouped: 0,
  },
  { id: '2', title: 'Buy milk', project: 'Home', day: 'Today', grouped: 2 },
  { id: '3', title: 'Pack bags', project: 'Trip', day: 'Today', grouped: 1 },
  { id: '4', title: 'Fix door', project: 'Home', day: 'Friday', grouped: 3 },
] as const;

export function TableFilm({ reached }: FilmProps) {
  const hasKey = reached('key');
  const isGrouped = reached('project');
  const isSorted = reached('place');
  const isPrimary = reached('primary');
  const isAsked = reached('ask');
  const isRead = reached('group');
  return (
    <Film>
      <Part at={[200, 192]}>
        <Sheet size={[392, 244]} />
      </Part>
      <Part at={[86, 192]} isShown={hasKey && !isRead}>
        <Slab
          size={[152, 232]}
          fill="none"
          isDashed={!isPrimary}
          edge="var(--muted-foreground)"
        />
      </Part>
      <Part at={[86, 24]} isShown={hasKey}>
        <Words size={17}>{isPrimary ? 'Primary key' : 'Key'}</Words>
      </Part>
      <Part at={[56, 52]} isShown={reached('partition')}>
        <Words size={14}>Partition key</Words>
      </Part>
      <Part at={[140, 52]} isShown={reached('sort')}>
        <Words size={14}>Sort key</Words>
      </Part>
      {TASKS.map(({ id, title, project, day, grouped }, i) => {
        const y = isGrouped
          ? 102 + grouped * 50 + (grouped > 1 ? 16 : 0)
          : 108 + i * 56;
        const isOther = isRead && project !== 'Trip';
        const at = (x: number) => [x, y] as const;
        return (
          <g key={id}>
            <Part
              at={at(isGrouped ? 132 : hasKey ? 190 : 42)}
              isQuiet={isOther}
            >
              <Slab
                size={[46, 38]}
                fill={isSorted ? COLOURS.id : 'card'}
                says={id}
                textSize={16}
              />
            </Part>
            <Part
              at={at(isGrouped ? 228 : hasKey ? 275 : 132)}
              isQuiet={isOther}
            >
              <Slab
                size={[112, 38]}
                fill={COLOURS.title}
                says={title}
                textSize={16}
              />
            </Part>
            <Part
              at={at(isGrouped ? 330 : 344)}
              isShown={!hasKey || isGrouped}
              isQuiet={isOther}
            >
              <Slab size={[76, 38]} fill={COLOURS.day} says={day} />
            </Part>
            <Part
              at={at(isGrouped ? 58 : hasKey ? 363 : 244)}
              isQuiet={isOther}
            >
              <Slab
                size={[hasKey && !isGrouped ? 50 : 80, 38]}
                fill={COLOURS.project}
                says={project}
                textSize={hasKey && !isGrouped ? 14 : 16}
              />
            </Part>
          </g>
        );
      })}
      <Line from={[16, 184]} to={[384, 184]} isShown={isGrouped && !isAsked} />
      <Part at={[292, 32]} isShown={isAsked}>
        <Ask says="Tasks in Trip?" width={160} />
      </Part>
      <Spotlight at={[193, 127]} size={[350, 88]} isShown={isRead} />
    </Film>
  );
}
