import { Schema } from 'effect';
import type { PlayedBy } from '../contract/index.js';
import type { App } from './naming.js';

const Started = Schema.Struct({
  isAdded: Schema.Boolean,
  hadData: Schema.Boolean,
});

export const ForTests = Schema.Struct({
  usedBy: Schema.Array(Schema.String),
  started: Schema.NullOr(Started),
});

export type ForTests = typeof ForTests.Type;

interface Kept {
  readonly tests?: ForTests;
}

export type End =
  | { readonly _tag: 'Leave' }
  | { readonly _tag: 'Keep'; readonly tests: ForTests | null }
  | { readonly _tag: 'Stop' }
  | { readonly _tag: 'Remove'; readonly withData: boolean };

const LEAVE: End = { _tag: 'Leave' };

export const testsShown = ({ tests }: Kept) => ({
  isForTests: tests !== undefined && tests.started !== null,
  usedBy: tests?.usedBy ?? [],
});

export const isUsedByOthers = ({ tests }: Kept, holder?: string) =>
  tests?.usedBy.some((one) => one !== holder) ?? false;

export const isAsPlayed = (
  { startedAt, tree }: { readonly startedAt: number; readonly tree?: string },
  play: PlayedBy,
  rebuild: boolean,
) =>
  startedAt >= play.since ||
  (!rebuild && play.tree !== null && tree === play.tree);

export const startedByTests = (
  before: Kept | undefined,
  { isUp, hasData }: { readonly isUp: boolean; readonly hasData: boolean },
): ForTests['started'] =>
  isUp && !testsShown(before ?? {}).isForTests
    ? null
    : {
        isAdded: before === undefined,
        hadData: hasData,
        ...before?.tests?.started,
      };

export const usedAlso = (
  { tests }: Kept,
  { instances }: Pick<App, 'instances'>,
  { play, part }: PlayedBy,
  started: ForTests['started'] = tests?.started ?? null,
): ForTests => ({
  usedBy: [
    ...new Set([
      ...(tests?.usedBy ?? []),
      instances === 'many-per-worktree' ? part : play,
    ]),
  ],
  started,
});

const ended = ({ isAdded, hadData }: typeof Started.Type): End =>
  isAdded ? { _tag: 'Remove', withData: !hadData } : { _tag: 'Stop' };

export const endAfter = (
  { tests }: Kept,
  holder: string,
  keepOpen: boolean,
): End => {
  if (tests === undefined || !tests.usedBy.includes(holder)) return LEAVE;
  const usedBy = tests.usedBy.filter((one) => one !== holder);
  const started = keepOpen ? null : tests.started;
  if (usedBy.length > 0) return { _tag: 'Keep', tests: { usedBy, started } };
  return started === null ? { _tag: 'Keep', tests: null } : ended(started);
};

export const endLeft = ({ tests }: Kept): End => {
  if (tests === undefined) return LEAVE;
  return tests.started === null
    ? { _tag: 'Keep', tests: null }
    : ended(tests.started);
};
