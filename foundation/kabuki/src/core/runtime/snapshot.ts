import type { ActorType, AnyActor, Types } from '../actor/index.ts';
import { Runtime } from './runtime.ts';
import {
  changesOf,
  instanceAt,
  isMany,
  pathTo,
  workersOf,
} from '../snapshot/index.ts';
import { put as putAt } from './instance/index.ts';
import type { Live, Put } from './instance/index.ts';
import type {
  Change,
  Instance,
  Path,
  Snapshot as Of,
  WantedWorker,
} from '../snapshot/index.ts';
import type { Entry } from '../snapshot/index.ts';
import { initial } from '../snapshot/index.ts';
import { load as loadSaved, save as saveOf } from '../snapshot/index.ts';
import type { SavedSnapshot } from '../snapshot/index.ts';

/** The whole app as one value: every Instance, and the app's Time. */
export type Snapshot<A = AnyActor> = Of<A>;

type VoidActor = ActorType<
  string,
  void,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any
>;

/**
 * The app right after init, from the root's Input.
 *
 * The same value each time it is asked with the same Input.
 */
const init: {
  <A extends VoidActor>(actor: A, input?: Types<A>['input']): Snapshot<A>;
  <A extends AnyActor>(
    actor: A,
    ...args: undefined extends Types<A>['input']
      ? [input?: Types<A>['input']]
      : [input: Types<A>['input']]
  ): Snapshot<A>;
} = <A extends AnyActor>(actor: A, input?: Types<A>['input']): Snapshot<A> =>
  initial(actor.definition, input) as Snapshot<A>;

const warned = new WeakSet<Entry>();

const whatOf = (entry: Entry): string =>
  'data' in entry ? `data "${entry.data?.name}"` : String(entry.message?._tag);

/**
 * The Snapshot after the entries, played in order from `start` on a Runtime
 * in `mode: 'snapshot'`: the same Instance code a live Runtime runs, with no
 * Worker, read, Provide or Command.
 *
 * An entry that no longer fits its Actor is warned of, once, and skipped.
 */
const replay = <A extends AnyActor>(
  actor: A,
  start: Snapshot<A>,
  entries: ReadonlyArray<Entry>,
): Snapshot<A> => {
  const runtime = Runtime.make(actor as AnyActor, {
    snapshot: start as Snapshot,
    mode: 'snapshot',
  });
  entries.forEach((entry, index) => {
    try {
      runtime.apply(entry);
    } catch (error) {
      if (warned.has(entry)) return;
      warned.add(entry);
      console.warn(
        `[@kestack/kabuki] Replay diverged at entry ${index}, ${whatOf(entry)} for ${entry.to}, and skips it: ${(error as Error).message}`,
      );
    }
  });
  return runtime.snapshot as Snapshot<A>;
};

/** The Instance at a Path, with everything under it, if it is in the Snapshot. */
const at = <B>(
  snapshot: Snapshot<any>,
  path: Path<B>,
): Instance<B> | undefined =>
  instanceAt(snapshot.root, path) as Instance<B> | undefined;

/**
 * The Snapshot with something else held at one Path: a Model, State or Props of
 * your own, and the same for its Children by their slots.
 *
 * The Children are brought in line as after an Update. No Update, Command or
 * Emit runs, so nothing above it changes, and what you give need not be
 * something the app can get into. Throws when it does not match its Schemas.
 */
const put = <A extends AnyActor>(
  actor: A,
  snapshot: Snapshot<A>,
  path: Path<any>,
  given: Put,
): Snapshot<A> => {
  const runtime = Runtime.make(actor as AnyActor, {
    snapshot: snapshot as Snapshot,
    mode: 'snapshot',
  });
  const live = runtime.at(path) as unknown as Live | undefined;
  if (live === undefined)
    throw new TypeError(`[@kestack/kabuki] nothing is at ${path}`);
  putAt(live, given);
  return runtime.snapshot as Snapshot<A>;
};

/**
 * The Workers the data asks for at an Instance, from the Snapshot and the
 * root's Actor alone: the ones a Runtime runs there, by the same rule, whatever
 * each is doing.
 *
 * None for an Instance not in the Snapshot.
 */
const workers = (
  actor: AnyActor,
  snapshot: Snapshot<any>,
  path: Path<any>,
): ReadonlyArray<WantedWorker> => {
  const found = pathTo(actor.definition, snapshot.root, path)?.at(-1);
  return found ? workersOf(found.definition, found.instance) : [];
};

/**
 * What changed from one Snapshot of the app to another, per Instance, in the
 * tree's order: each one added or removed, with its data, and each one kept
 * whose State, Model, Props or wanted Workers differ.
 *
 * Every part that is the same object in both is skipped, so the Snapshots
 * around one Message are compared along the path it changed alone. None when
 * nothing changed.
 */
const changes = (
  actor: AnyActor,
  before: Snapshot<any>,
  after: Snapshot<any>,
): ReadonlyArray<Change> =>
  changesOf(actor.definition, before.root, after.root);

/** The Snapshot as plain JSON, every value as its Actor's Schemas encode it: the same object for the same Snapshot. */
const save = <A extends AnyActor>(
  actor: A,
  snapshot: Snapshot<A>,
): SavedSnapshot => saveOf(actor.definition, snapshot as Snapshot);

/**
 * A Snapshot saved before, read with the Actor's code as it is now.
 *
 * Throws, saying why, if it no longer fits the code.
 */
const load = <A extends AnyActor>(
  actor: A,
  saved: SavedSnapshot,
): Snapshot<A> => loadSaved(actor.definition, saved) as Snapshot<A>;

/** The whole app as one value, read from a Runtime, and the functions that make, replay, read and save it. */
export const Snapshot = {
  init,
  replay,
  put,
  at,
  workers,
  changes,
  isMany,
  save,
  load,
};
