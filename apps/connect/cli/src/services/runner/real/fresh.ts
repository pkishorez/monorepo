import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { Effect } from 'effect';
import { tableBreaks } from '@kestack/connect-plugin-contract/package';
import {
  type Begun,
  type BeginAsked,
  type CheckAsked,
  type Checked,
  MoveFailed,
  type PluginHome,
} from '../contract/index.js';

const DATABASE = 'plugin';

const SIDES = ['.db', '.db-wal', '.db-shm', '.db-journal'];

const MARK = 'version';

const TABLES = 'tables';

const EARLIER = 'earlier';

const markOf = (home: PluginHome) => join(home.folder, MARK);

const tablesOf = (home: PluginHome) => join(home.folder, TABLES);

const lastRun = (home: PluginHome) => {
  const mark = markOf(home);
  return existsSync(mark) ? readFileSync(mark, 'utf8').trim() || null : null;
};

const keptTables = (home: PluginHome) => {
  const folder = tablesOf(home);
  return existsSync(folder)
    ? readdirSync(folder)
        .filter((file) => file.endsWith('.json'))
        .sort()
        .map((file) => readFileSync(join(folder, file), 'utf8'))
    : [];
};

const freeTag = (taken: (tag: string) => boolean, tag: string) => {
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? tag : `${tag}-${n}`;
    if (!taken(candidate)) return candidate;
  }
};

const setAside = (home: PluginHome, previous: string | null) => {
  const { data } = home;
  const present = SIDES.filter((side) =>
    existsSync(join(data, `${DATABASE}${side}`)),
  );
  const tag = freeTag(
    (candidate) =>
      SIDES.some((side) =>
        existsSync(join(data, `${DATABASE}.${candidate}${side}`)),
      ) || existsSync(join(home.folder, `${TABLES}.${candidate}`)),
    previous ?? EARLIER,
  );
  if (existsSync(tablesOf(home)))
    renameSync(tablesOf(home), join(home.folder, `${TABLES}.${tag}`));
  return present.map((side) => {
    const to = `${DATABASE}.${tag}${side}`;
    renameSync(join(data, `${DATABASE}${side}`), join(data, to));
    return to;
  });
};

const keep = (home: PluginHome, version: string, tables: string | null) => {
  if (tables === null) return;
  const folder = tablesOf(home);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, `${version}.json`), tables);
};

const settle = ({ home, version, tables, fresh }: BeginAsked): Begun => {
  const previous = lastRun(home);
  const setAsideAs =
    fresh && previous !== version && existsSync(home.folder)
      ? setAside(home, previous)
      : [];
  mkdirSync(home.folder, { recursive: true });
  writeFileSync(markOf(home), `${version}\n`);
  keep(home, version, tables);
  return { previous, setAside: setAsideAs };
};

const messageOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

export const begin = (asked: BeginAsked): Effect.Effect<Begun, MoveFailed> =>
  Effect.try({
    try: () => settle(asked),
    catch: (cause) =>
      new MoveFailed({
        message: `Could not set its database aside for a fresh Version: ${messageOf(cause)}`,
      }),
  });

const kept = (home: PluginHome) =>
  Effect.try({
    try: () => ({ last: lastRun(home), earlier: keptTables(home) }),
    catch: (cause) => `the tables it kept cannot be read: ${messageOf(cause)}`,
  });

export const check = ({ home, tables }: CheckAsked): Effect.Effect<Checked> =>
  Effect.gen(function* () {
    const { last, earlier } = yield* kept(home);
    const breaks = yield* tableBreaks(earlier, tables).pipe(
      Effect.catch((unreadable) =>
        Effect.succeed([`its ${unreadable.message}`]),
      ),
    );
    return { last, breaks };
  }).pipe(Effect.catch((why) => Effect.succeed({ last: null, breaks: [why] })));
