import type { ActorDefinition, Tagged } from '../actor/index.ts';
import { actorFor } from '../snapshot/index.ts';
import type { SavedSnapshot } from '../snapshot/index.ts';
import type { HistoryEntry } from './replay.ts';

/** A History as plain JSON, to keep and load again: its start as a saved Snapshot, and every Message as its Actor's Schema encodes it. */
export interface SavedHistory {
  readonly start: SavedSnapshot;
  /** Oldest first, by id. */
  readonly entries: ReadonlyArray<HistoryEntry>;
  readonly head: number | null;
}

const encoded = new WeakMap<
  ActorDefinition,
  WeakMap<HistoryEntry, HistoryEntry>
>();

const known = (root: ActorDefinition) => {
  let byEntry = encoded.get(root);
  if (!byEntry) encoded.set(root, (byEntry = new WeakMap()));
  return byEntry;
};

export const encodeEntry = (
  root: ActorDefinition,
  entry: HistoryEntry,
): HistoryEntry => {
  const cache = known(root);
  const found = cache.get(entry);
  if (found) return found;
  const written = Object.freeze(convert(root, entry, 'encode'));
  cache.set(entry, written);
  return written;
};

export const decodeEntry = (
  root: ActorDefinition,
  entry: HistoryEntry,
): HistoryEntry => {
  const decoded = convert(root, entry, 'decode');
  if (decoded !== entry) known(root).set(decoded, entry);
  return decoded;
};

const convert = (
  root: ActorDefinition,
  entry: HistoryEntry,
  way: 'encode' | 'decode',
): HistoryEntry => {
  try {
    const definition = actorFor(root, entry.to);
    if (!definition) return entry;
    if (!('data' in entry))
      return {
        ...entry,
        message: definition.encoding.message[way](entry.message) as Tagged,
      };
    const { name } = entry.data;
    const read = Object.hasOwn(definition.data, name)
      ? definition.data[name]
      : undefined;
    return read
      ? {
          ...entry,
          data: { ...entry.data, value: read.encoding[way](entry.data.value) },
        }
      : entry;
  } catch {
    return entry;
  }
};

export const checkSaved = (saved: SavedHistory): void => {
  const fail = (why: string) => {
    throw new TypeError(
      `[@kestack/kabuki] the saved History is corrupt: ${why}`,
    );
  };
  if (!saved || !Array.isArray(saved.entries)) fail('it has no entries');
  const seen = new Set<number>();
  let last = -1;
  saved.entries.forEach((entry, index) => {
    const id = entry?.id;
    if (entry && !('message' in entry) && !('data' in entry))
      fail(`entry ${index} is neither a Message nor a value a read set`);
    if (!(Number.isInteger(id) && id > last))
      fail(`entry ${index} has the id ${id}, not one after ${last}`);
    const { parent } = entry;
    if (parent !== null && !seen.has(parent))
      fail(`entry ${id} follows ${parent}, not an entry before it`);
    seen.add(id);
    last = id;
  });
  const { head } = saved;
  if (head !== null && !seen.has(head))
    fail(`its Head ${head} is not one of its ${saved.entries.length} entries`);
};
