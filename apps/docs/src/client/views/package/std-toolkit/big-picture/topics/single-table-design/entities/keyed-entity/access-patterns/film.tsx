import type { FilmProps } from '../../../../../../../../shared/big-picture/index.ts';
import {
  Ask,
  Film,
  Part,
  Sheet,
  Slab,
  Spotlight,
  Words,
} from '../../../../../../../../shared/film/index.ts';

const FIELDS = [
  { name: 'Id', fill: 'sand' },
  { name: 'Title', fill: 'honey' },
  { name: 'Project', fill: 'leaf' },
  { name: 'Day', fill: 'ice' },
] as const;
const PATTERNS = [
  {
    shown: 'question',
    told: 'project',
    asks: 'Tasks in this project?',
    partition: { name: 'Project', fill: 'leaf', cue: 'partition', from: 194 },
    sort: 'sort',
    y: 82,
  },
  {
    shown: 'today',
    told: 'today',
    asks: 'Tasks due today?',
    partition: { name: 'Day', fill: 'ice', cue: 'day', from: 246 },
    sort: 'day',
    y: 238,
  },
] as const;
const TASKS = [
  { id: '1', title: 'Book flights', project: 'Trip', day: 'Today', by: [0, 0] },
  { id: '2', title: 'Fix door', project: 'Home', day: 'Friday', by: [2, 2] },
  { id: '3', title: 'Pack bags', project: 'Trip', day: 'Friday', by: [1, 3] },
  { id: '4', title: 'Buy milk', project: 'Home', day: 'Today', by: [3, 1] },
] as const;
const INDEXES = [
  { x: 102, fill: 'leaf', asks: 'Tasks in Trip?' },
  { x: 298, fill: 'ice', asks: 'Due today?' },
] as const;
const row = (place: number) => 84 + place * 40 + (place > 1 ? 12 : 0);

export function AccessPatternsFilm({ reached }: FilmProps) {
  const isFilled = reached('fills');
  const isAsked = reached('both') && !reached('shared');
  const isShared = reached('shared');
  return (
    <Film>
      <Part at={[74, 160]} isShown={!isFilled}>
        <Sheet size={[140, 304]} title="Task" />
        {FIELDS.map(({ name, fill }, i) => (
          <Part key={name} at={[0, -70 + i * 52]}>
            <Slab size={[112, 42]} fill={fill} says={name} textSize={18} />
          </Part>
        ))}
      </Part>
      {PATTERNS.map(({ shown, told, asks, partition, sort, y }, i) => {
        const indexName = i === 0 ? 'Primary index' : 'GSI1';
        const hasIndex = reached(i === 0 ? 'primary' : 'gsi');
        const isNamed = i === 1 && reached('name');
        const hasPartition = reached(partition.cue);
        const hasSort = reached(sort);
        return (
          <g key={asks}>
            <Part at={[274, y]} isShown={reached(shown) && !isFilled}>
              <Sheet size={[240, 148]} />
              <Part at={[0, -48]}>
                <Slab
                  size={[216, 38]}
                  fill="plum"
                  says={reached(told) ? asks : '?'}
                  textSize={18}
                />
              </Part>
              <Part at={[0, -12]} isShown={hasIndex}>
                <Words>{isNamed ? `${indexName}, by day` : indexName}</Words>
              </Part>
              {['Partition key', 'Sort key'].map((says, at) => (
                <Part
                  key={says}
                  at={[-56 + at * 112, 0]}
                  isShown={hasIndex}
                  after={0.2}
                >
                  <Words at={[0, 11]} size={14} ink="var(--muted-foreground)">
                    {says}
                  </Words>
                  <Part
                    at={[0, 42]}
                    isShown={!(at === 0 ? hasPartition : hasSort)}
                  >
                    <Slab
                      size={[104, 38]}
                      fill="none"
                      isDashed
                      edge="var(--muted-foreground)"
                    />
                  </Part>
                </Part>
              ))}
            </Part>
            <Part
              at={hasPartition ? [218, y + 42] : [74, partition.from]}
              isShown={hasPartition && !isFilled}
            >
              <Slab
                size={[104, 38]}
                fill={partition.fill}
                says={partition.name}
                textSize={17}
              />
            </Part>
            <Part
              at={hasSort ? [330, y + 42] : [74, 90]}
              isShown={hasSort && !isFilled}
              after={i === 1 ? 0.25 : 0}
            >
              <Slab size={[104, 38]} fill="sand" says="Id" textSize={17} />
            </Part>
          </g>
        );
      })}
      {INDEXES.map(({ x, fill, asks }, at) => {
        const isAside = isShared && at === 0;
        return (
          <g key={asks}>
            <Part
              at={[x, 186]}
              isShown={isFilled}
              isQuiet={isAside}
              after={0.2}
            >
              <Sheet size={[192, 256]} />
            </Part>
            <Part
              at={[x, 28]}
              isShown={isFilled && !isAsked}
              isQuiet={isAside}
              after={0.2}
            >
              <Words size={17}>{at === 0 ? 'Primary index' : 'GSI1'}</Words>
            </Part>
            {TASKS.map(({ id, title, project, day, by }, i) => (
              <Part
                key={id}
                at={[x, row(by[at] ?? 0)]}
                isShown={isFilled}
                isQuiet={
                  isShared ||
                  (isAsked &&
                    (at === 0 ? project : day) !==
                      (at === 0 ? 'Trip' : 'Today'))
                }
                after={isAsked || isShared ? 0 : 0.3}
              >
                <Part at={[44, 0]}>
                  <Slab
                    size={[92, 34]}
                    fill="honey"
                    says={title}
                    textSize={14}
                  />
                </Part>
                <Part
                  at={[isFilled ? -63 : -20, 0]}
                  isShown={isFilled}
                  after={0.8 + i * 0.08}
                >
                  <Slab
                    size={[54, 34]}
                    fill={fill}
                    says={at === 0 ? project : day}
                    textSize={14}
                  />
                </Part>
                <Part
                  at={[isFilled ? -19 : 10, 0]}
                  isShown={isFilled}
                  after={0.8 + i * 0.08}
                >
                  <Slab size={[26, 34]} fill="sand" says={id} />
                </Part>
              </Part>
            ))}
            <Part at={[x, 28]} isShown={isAsked}>
              <Ask says={asks} width={156} />
            </Part>
            <Spotlight at={[x, 104]} size={[180, 74]} isShown={isAsked} />
          </g>
        );
      })}
      <Part at={[298, 276]} isShown={isShared}>
        <Part at={[-63, 0]}>
          <Slab size={[54, 34]} fill="clay" says="Ada" textSize={14} />
        </Part>
        <Part at={[-19, 0]}>
          <Slab size={[26, 34]} fill="sand" says="1" />
        </Part>
        <Part at={[44, 0]}>
          <Slab size={[92, 34]} fill="leaf" says="Trip" textSize={14} />
        </Part>
      </Part>
      <Spotlight at={[298, 276]} size={[180, 34]} isShown={isShared} />
    </Film>
  );
}
