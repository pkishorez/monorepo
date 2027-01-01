import {
  Part,
  Sheet,
  Slab,
  Words,
} from '../../../../../../../shared/film/index.ts';

const FIELDS = {
  id: { name: 'Id', fill: 'sand', width: 64 },
  title: { name: 'Title', fill: 'honey', width: 112 },
  project: { name: 'Project', fill: 'leaf', width: 92 },
  day: { name: 'Day', fill: 'ice', width: 76 },
} as const;
type Field = keyof typeof FIELDS;
const ALL: readonly Field[] = ['id', 'title', 'project', 'day'];
const LEFT = 16;
const BETWEEN = 8;

export interface Task {
  readonly id: string;
  readonly title: string;
  readonly project: string;
  readonly day: string;
}

export const TASKS: readonly Task[] = [
  { id: '3', title: 'Pack bags', project: 'Trip', day: 'Friday' },
  { id: '4', title: 'Buy milk', project: 'Home', day: 'Today' },
  { id: '1', title: 'Book flights', project: 'Trip', day: 'Today' },
  { id: '2', title: 'Fix door', project: 'Home', day: 'Friday' },
];

export const inPlace = (place: number, first: number, height: number) =>
  place * height + (first > 0 && place >= first ? 18 : 0);

const column = (columns: readonly Field[], field: Field) =>
  LEFT +
  FIELDS[field].width / 2 +
  columns
    .slice(0, columns.indexOf(field))
    .reduce((sum, before) => sum + FIELDS[before].width + BETWEEN, 0);

export function IndexRows({
  columns,
  ids,
  first = 2,
  tasks = TASKS,
  isShown = () => true,
  isQuiet = () => false,
}: {
  readonly columns: readonly Field[];
  readonly ids: string;
  readonly first?: number;
  readonly tasks?: readonly Task[];
  readonly isShown?: (field: Field) => boolean;
  readonly isQuiet?: (task: Task) => boolean;
}) {
  return (
    <>
      <Part at={[200, 180]}>
        <Sheet size={[392, 268]} />
      </Part>
      {ALL.map((field) => (
        <Part
          key={field}
          at={[column(columns, field), 61]}
          isShown={isShown(field)}
        >
          <Words ink="var(--muted-foreground)">{FIELDS[field].name}</Words>
        </Part>
      ))}
      {tasks.map((task) => {
        const y =
          100 + inPlace(ids.indexOf(task.id), first, first > 0 ? 48 : 54);
        return ALL.map((field) => (
          <Part
            key={`${task.id}-${field}`}
            at={[column(columns, field), y]}
            isShown={isShown(field) || field === 'title'}
            isQuiet={isQuiet(task)}
          >
            <Slab
              size={[FIELDS[field].width, 40]}
              fill={FIELDS[field].fill}
              says={task[field]}
              textSize={17}
            />
          </Part>
        ));
      })}
    </>
  );
}

export function IndexKeys({
  sort,
  isShown = true,
  hasPartition = true,
  hasSort = true,
}: {
  readonly sort: Field;
  readonly isShown?: boolean;
  readonly hasPartition?: boolean;
  readonly hasSort?: boolean;
}) {
  const keys = [
    { says: 'Partition key', width: 102, isSet: hasPartition, x: 59 },
    {
      says: 'Sort key',
      width: 72,
      isSet: hasSort,
      x: sort === 'id' ? 152 : 156,
    },
  ] as const;
  return keys.map(({ says, width, isSet, x }) => (
    <Part key={says} at={[x, 24]} isShown={isShown}>
      <Slab
        size={[width, 32]}
        fill={isSet ? 'stone' : 'none'}
        isDashed={!isSet}
        edge={isSet ? 'transparent' : 'var(--muted-foreground)'}
        says={says}
        textSize={15}
      />
    </Part>
  ));
}
