import { Effect } from 'effect';
import type { ActorDefinition } from '../actor/index.ts';
import { actorAt, actorFor, next } from '../snapshot/index.ts';
import type {
  DataSetEntry,
  MessageEntry,
  Snapshot,
} from '../snapshot/index.ts';

interface Numbered {
  /** Larger than every id before it; never reused while the History lives. */
  readonly id: number;
  /** The entry before it, or `null` right after the start. */
  readonly parent: number | null;
}

/** An entry as a History keeps it, a Message or a value a read set: numbered, and pointing at the one before it. */
export type HistoryEntry =
  | (MessageEntry & Numbered)
  | (DataSetEntry & Numbered);

export const whatOf = (entry: HistoryEntry): string =>
  'data' in entry ? `data "${entry.data?.name}"` : String(entry.message?._tag);

const BUDGET = 8;

interface Kept {
  readonly start: Snapshot;
  readonly snapshot: Snapshot;
}

const kept = new WeakMap<ActorDefinition, WeakMap<HistoryEntry, Kept>>();

export const remember = (
  root: ActorDefinition,
  start: Snapshot,
  entry: HistoryEntry,
  snapshot: Snapshot,
): void => {
  let byEntry = kept.get(root);
  if (!byEntry) kept.set(root, (byEntry = new WeakMap()));
  byEntry.set(entry, { start, snapshot });
};

export const recall = (
  root: ActorDefinition,
  start: Snapshot,
  entry: HistoryEntry,
): Snapshot | undefined => {
  const found = kept.get(root)?.get(entry);
  return found && found.start === start ? found.snapshot : undefined;
};

const nearest = (
  root: ActorDefinition,
  start: Snapshot,
  to: HistoryEntry | null,
  entryOf: (id: number) => HistoryEntry,
) => {
  const left: Array<HistoryEntry> = [];
  for (
    let at = to;
    at !== null;
    at = at.parent === null ? null : entryOf(at.parent)
  ) {
    const found = recall(root, start, at);
    if (found) return { from: found, left: left.reverse() };
    left.push(at);
  }
  return { from: start, left: left.reverse() };
};

export const replayTo = (
  root: ActorDefinition,
  start: Snapshot,
  to: HistoryEntry | null,
  entryOf: (id: number) => HistoryEntry,
): Snapshot => {
  const { from, left } = nearest(root, start, to, entryOf);
  return left.reduce((before, entry) => {
    const after = played(root, before, entry);
    remember(root, start, entry, after);
    return after;
  }, from);
};

export const replayingTo = (
  root: ActorDefinition,
  start: Snapshot,
  to: HistoryEntry | null,
  entryOf: (id: number) => HistoryEntry,
): Effect.Effect<Snapshot> =>
  Effect.gen(function* () {
    const { from, left } = nearest(root, start, to, entryOf);
    let snapshot = from;
    let since = performance.now();
    for (const entry of left) {
      snapshot = played(root, snapshot, entry);
      remember(root, start, entry, snapshot);
      if (performance.now() - since >= BUDGET) {
        yield* Effect.yieldNow;
        since = performance.now();
      }
    }
    return snapshot;
  });

const played = (
  root: ActorDefinition,
  snapshot: Snapshot,
  entry: HistoryEntry,
): Snapshot => {
  try {
    return next(root, snapshot, entry).snapshot;
  } catch (error) {
    diverged(entry, error);
    return { root: snapshot.root, at: entry.at };
  }
};

export const strict = (
  root: ActorDefinition,
  start: Snapshot,
  saved: ReadonlyArray<HistoryEntry>,
  decode: (entry: HistoryEntry) => HistoryEntry,
): void => {
  const left = new Map<number | null, number>();
  for (const { parent } of saved) left.set(parent, (left.get(parent) ?? 0) + 1);
  const after = new Map<number | null, Snapshot>([[null, start]]);
  for (const entry of saved) {
    const before = after.get(entry.parent)!;
    const remaining = left.get(entry.parent)! - 1;
    left.set(entry.parent, remaining);
    if (remaining === 0) after.delete(entry.parent);

    if (!actorFor(root, entry.to))
      throw mismatch(entry, 'the code no longer has a slot on its way');
    const decoded = decode(entry);
    if (decoded === entry && actorAt(root, before.root, entry.to))
      throw mismatch(entry, "it no longer decodes with its Actor's Schemas");
    let result: ReturnType<typeof next>;
    try {
      result = next(root, before, decoded);
    } catch (error) {
      throw mismatch(entry, (error as Error).message);
    }
    if (left.has(entry.id)) after.set(entry.id, result.snapshot);
  }
};

const mismatch = (entry: HistoryEntry, reason: string) =>
  new Error(
    `[@kestack/kabuki] the saved History no longer fits the code at entry ${entry.id}, ${whatOf(entry)} for ${entry.to}: ${reason}`,
  );

const warned = new WeakSet<HistoryEntry>();

const diverged = (entry: HistoryEntry, error: unknown) => {
  if (warned.has(entry)) return;
  warned.add(entry);
  console.warn(
    `[@kestack/kabuki] Replay diverged at entry ${entry.id}, ${whatOf(entry)} for ${entry.to}, and skips it: ${(error as Error).message}`,
  );
};
