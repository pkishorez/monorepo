import type { FilmProps } from '../../../../../shared/big-picture/index.ts';
import {
  Ask,
  Film,
  Part,
  Sheet,
  Slab,
  Spotlight,
  Words,
} from '../../../../../shared/film/index.ts';

const TABLES = [
  { name: 'Tasks', x: 70 },
  { name: 'Projects', x: 200 },
  { name: 'Settings', x: 330 },
] as const;
const ROWS = [
  {
    name: 'Book flights',
    kind: 'task',
    fill: 'honey',
    sql: [70, 138],
    mixed: 98,
    own: 62,
  },
  {
    name: 'Trip',
    kind: 'project',
    fill: 'leaf',
    sql: [200, 138],
    mixed: 62,
    own: 194,
  },
  {
    name: 'Buy milk',
    kind: 'task',
    fill: 'honey',
    sql: [70, 222],
    mixed: 218,
    own: 146,
  },
  {
    name: 'Dark theme',
    kind: 'settings',
    fill: 'sand',
    sql: [330, 138],
    mixed: 266,
    own: 278,
  },
  {
    name: 'Home',
    kind: 'project',
    fill: 'leaf',
    sql: [200, 180],
    mixed: 182,
    own: 230,
  },
  {
    name: 'Pack bags',
    kind: 'task',
    fill: 'honey',
    sql: [70, 180],
    mixed: 134,
    own: 98,
  },
] as const;
const PARTITIONS = [
  { mixed: 'Trip', own: 'Task, Trip', from: [98, 104], to: [80, 68] },
  { mixed: 'Home', own: 'Task, Home', from: [200, 68], to: [146, 32] },
  { mixed: 'Settings', own: 'Settings', from: [266, 32], to: [278, 32] },
] as const;

export function SingleTableDesignFilm({ reached }: FilmProps) {
  const isOne = reached('one');
  const isGrouped = reached('partitions');
  const isOurs = reached('ours');
  const isTogether = reached('together') && !isOurs;
  const isMix = reached('mix') && !isOurs;
  const isOnly = reached('only');
  const title = isOurs
    ? 'In std-toolkit'
    : reached('rick')
      ? 'As Rick Houlihan teaches it'
      : 'One table';
  return (
    <Film>
      <Part at={[200, 40]} isShown={reached('sql') && !isOne}>
        <Words size={20}>SQL</Words>
      </Part>
      {TABLES.map(({ name, x }, i) => (
        <Part
          key={name}
          at={[x, 168]}
          isShown={reached('sql') && !isOne}
          after={i * 0.1}
        >
          <Sheet size={[124, 192]} title={name} />
        </Part>
      ))}
      <Part at={[200, 160]} isShown={isOne}>
        <Sheet size={[392, 312]} />
      </Part>
      <Part at={[200, 26]} isShown={isOne && !isTogether && !isOnly}>
        <Words size={17}>{title}</Words>
      </Part>
      {PARTITIONS.map(({ mixed, own, from, to }, i) => (
        <Part
          key={mixed}
          at={[66, isOurs ? to[0] : from[0]]}
          isShown={isGrouped}
          isQuiet={i > 0 && (isTogether || isOnly)}
          after={isOurs ? 0 : 0.3}
        >
          <Slab
            size={[100, isOurs ? to[1] : from[1]]}
            fill="card"
            says={isOurs ? own : mixed}
          />
        </Part>
      ))}
      <Part
        at={[66, 212]}
        isShown={isOurs}
        isQuiet={isOnly}
        after={isOurs ? 0.3 : 0}
      >
        <Slab size={[100, 68]} fill="card" says="Project" />
      </Part>
      {ROWS.map(({ name, kind, fill, sql, mixed, own }, i) => {
        const isFound = isOurs
          ? own < 110
          : name === 'Trip' || mixed === 98 || mixed === 134;
        const y = isOurs ? own : isGrouped ? mixed : 66 + i * 43;
        return (
          <Part
            key={name}
            at={isOne ? [isMix ? 212 : isGrouped ? 256 : 200, y] : sql}
            isQuiet={!isFound && (isTogether || isOnly)}
          >
            <Slab
              size={[isOne ? (isMix ? 176 : isGrouped ? 264 : 240) : 108, 32]}
              fill={fill}
              says={name}
            />
            <Part at={[isMix ? 134 : 110, 0]} isShown={isMix && isFound}>
              <Words size={16}>{kind}</Words>
            </Part>
          </Part>
        );
      })}
      <Spotlight
        at={[202, 98]}
        size={[372, 104]}
        isShown={reached('mixed') && !isTogether && !isOurs}
      />
      <Part at={[200, 17]} isShown={isTogether}>
        <Ask says="Trip, with its tasks?" width={190} />
      </Part>
      <Part at={[200, 17]} isShown={isOnly}>
        <Ask says="Tasks in Trip?" width={160} />
      </Part>
    </Film>
  );
}
