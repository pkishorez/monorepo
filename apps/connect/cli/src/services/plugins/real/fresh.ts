import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { Effect } from 'effect';
import { type Begun, type BeginAsked, MoveFailed } from '../contract/index.js';

const DATABASE = 'plugin';

const SIDES = ['.db', '.db-wal', '.db-shm', '.db-journal'];

const MARK = 'version';

const EARLIER = 'earlier';

const markOf = (data: string) => join(dirname(data), MARK);

const lastRun = (data: string) => {
  const mark = markOf(data);
  return existsSync(mark) ? readFileSync(mark, 'utf8').trim() || null : null;
};

const freeTag = (data: string, tag: string) => {
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? tag : `${tag}-${n}`;
    if (
      !SIDES.some((side) =>
        existsSync(join(data, `${DATABASE}.${candidate}${side}`)),
      )
    )
      return candidate;
  }
};

const setAside = (data: string, previous: string | null) => {
  const present = SIDES.filter((side) =>
    existsSync(join(data, `${DATABASE}${side}`)),
  );
  if (present.length === 0) return [];
  const tag = freeTag(
    data,
    previous === null ? EARLIER : previous.slice(0, 12),
  );
  return present.map((side) => {
    const to = `${DATABASE}.${tag}${side}`;
    renameSync(join(data, `${DATABASE}${side}`), join(data, to));
    return to;
  });
};

const settle = ({ data, hash, fresh }: BeginAsked): Begun => {
  const previous = lastRun(data);
  const setAsideAs =
    fresh && previous !== hash && existsSync(data)
      ? setAside(data, previous)
      : [];
  mkdirSync(dirname(data), { recursive: true });
  writeFileSync(markOf(data), `${hash}\n`);
  return { previous, setAside: setAsideAs };
};

export const begin = (asked: BeginAsked): Effect.Effect<Begun, MoveFailed> =>
  Effect.try({
    try: () => settle(asked),
    catch: (cause) =>
      new MoveFailed({
        message: `Could not set its database aside for a fresh Version: ${cause instanceof Error ? cause.message : String(cause)}`,
      }),
  });
