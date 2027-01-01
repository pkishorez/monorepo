import type { FilmProps } from '../../../../../shared/big-picture/index.ts';
import {
  Ask,
  Film,
  Part,
  Sheet,
  Slab,
  Spotlight,
  Tick,
  Words,
} from '../../../../../shared/film/index.ts';

const COLOURS = { project: 'leaf', task: 'honey' } as const;
const ROWS = [
  {
    name: 'Trip',
    kind: 'project',
    app: [104, 92],
    sql: [104, 124],
    mixed: 66,
    byProject: 236,
    byDay: 236,
  },
  {
    name: 'Book flights',
    kind: 'task',
    app: [104, 178],
    sql: [296, 124],
    mixed: 102,
    byProject: 66,
    byDay: 66,
  },
  {
    name: 'Pack bags',
    kind: 'task',
    app: [104, 230],
    sql: [296, 170],
    mixed: 138,
    byProject: 102,
    byDay: 187,
  },
  {
    name: 'Home',
    kind: 'project',
    app: [296, 92],
    sql: [104, 170],
    mixed: 194,
    byProject: 272,
    byDay: 272,
  },
  {
    name: 'Fix door',
    kind: 'task',
    app: [296, 178],
    sql: [296, 216],
    mixed: 230,
    byProject: 151,
    byDay: 151,
  },
  {
    name: 'Buy milk',
    kind: 'task',
    app: [296, 230],
    sql: [296, 262],
    mixed: 266,
    byProject: 187,
    byDay: 102,
  },
] as const;
const MIXED = [
  { name: 'Trip', y: 102 },
  { name: 'Home', y: 230 },
] as const;
const OURS = [
  { byProject: 'Trip', byDay: 'Today', kind: 'tasks', y: 84 },
  { byProject: 'Home', byDay: 'Friday', kind: 'tasks', y: 169 },
  { byProject: 'All', byDay: 'All', kind: 'projects', y: 254 },
] as const;

export function SingleTableDesignFilm({ reached }: FilmProps) {
  const hasProjects = reached('projects');
  const hasTasks = reached('tasks');
  const isSql = reached('sql');
  const isOne = reached('one');
  const isGrouped = reached('partitions');
  const isOurs = reached('ours');
  const isMixed = reached('mixed') && !isOurs;
  const isTogether = reached('together') && !isOurs;
  const isTwo = reached('two');
  const isKnown = reached('know');
  const isByDay = reached('day') && !isTwo;
  const isOnly = reached('only') && !isTwo;
  const isAsked = isTwo && !isKnown;
  const title = isOurs
    ? 'In std-toolkit'
    : reached('rick')
      ? "Rick Houlihan's design"
      : 'One table';
  return (
    <Film>
      <Part at={[200, 24]} isShown={!isSql}>
        <Words size={20}>Your to-do app</Words>
      </Part>
      <Part at={[200, 58]} isShown={hasProjects && !isSql}>
        <Words ink="var(--muted-foreground)">Projects</Words>
      </Part>
      <Part at={[200, 144]} isShown={hasTasks && !isSql}>
        <Words ink="var(--muted-foreground)">Tasks</Words>
      </Part>
      {['Projects', 'Tasks'].map((name, i) => (
        <Part
          key={name}
          at={[104 + i * 192, 182]}
          isShown={isSql && !isOne}
          after={i * 0.1}
        >
          <Sheet size={[180, 236]} title={name} />
        </Part>
      ))}
      <Part at={[200, 24]} isShown={isSql && !isOne}>
        <Words size={20}>SQL</Words>
      </Part>
      <Part at={[200, 160]} isShown={isOne}>
        <Sheet size={[392, 312]} />
      </Part>
      <Part at={[200, 26]} isShown={isOne && !isTogether && !isAsked}>
        <Words size={18}>{title}</Words>
      </Part>
      {MIXED.map(({ name, y }, i) => (
        <Part
          key={name}
          at={[66, y]}
          isShown={isGrouped && !isOurs}
          isQuiet={isTogether && i > 0}
          after={isOurs ? 0 : 0.3}
        >
          <Slab size={[100, 108]} fill="card" says={name} textSize={18} />
        </Part>
      ))}
      {OURS.map(({ byProject, byDay, kind, y }, i) => (
        <Part
          key={i}
          at={[66, y]}
          isShown={isOurs}
          isQuiet={(isOnly && i > 0) || (isAsked && i === 1)}
          after={isOurs ? 0.3 : 0}
        >
          <Slab size={[100, 72]} fill="card" />
          <Words at={[0, -11]} size={18}>
            {isByDay ? byDay : byProject}
          </Words>
          <Words at={[0, 13]} size={14}>
            {isKnown ? `only ${kind}` : kind}
          </Words>
        </Part>
      ))}
      {ROWS.map(({ name, kind, app, sql, mixed, byProject, byDay }, i) => {
        const ours = isByDay ? byDay : byProject;
        const y = isOurs ? ours : isGrouped ? mixed : 70 + i * 42;
        const isFound = isTogether
          ? mixed < 140
          : isOnly
            ? ours < 110
            : byProject < 110 || name === 'Trip';
        const width = isGrouped ? 256 : isOne ? 240 : isSql ? 152 : 168;
        return (
          <Part
            key={name}
            at={isOne ? [isGrouped ? 256 : 200, y] : isSql ? sql : app}
            isShown={kind === 'project' ? hasProjects || i === 0 : hasTasks}
            isQuiet={!isFound && (isTogether || isOnly || isAsked)}
            after={isSql ? 0 : (i % 3) * 0.1}
          >
            <Slab
              size={[width, isOne ? 32 : 40]}
              fill={COLOURS[kind]}
              says={name}
              textSize={isOne ? 16 : 18}
            />
          </Part>
        );
      })}
      <Spotlight
        at={[200, 102]}
        size={[372, 108]}
        isShown={isMixed && !isTogether}
      />
      <Spotlight at={[200, 84]} size={[372, 72]} isShown={isOnly} />
      <Part at={[200, 19]} isShown={isTogether}>
        <Ask says="Trip, with its tasks?" width={190} />
      </Part>
      {['The tasks in Trip?', 'The project Trip?'].map((says, i) => (
        <Part
          key={says}
          at={[104 + i * 192, 19]}
          isShown={isAsked}
          after={i * 0.3}
        >
          <Ask says={says} width={172} />
        </Part>
      ))}
      {OURS.map(({ y }) => (
        <Tick key={y} at={[116, y - 32]} isShown={isKnown} />
      ))}
    </Film>
  );
}
