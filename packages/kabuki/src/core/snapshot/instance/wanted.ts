import type {
  ActorDefinition,
  AnyHeld,
  WorkerDefinition,
} from '../../actor/index.ts';
import { heldOf } from './data.ts';
import type { Instance } from './instance.ts';

/*
 * The Workers an Instance's data asks for: each Worker's Condition, read
 * from its Model, State, Props and data, names the keys it runs for. The
 * Runtime starts and stops Workers by it, and a tool reads it from a
 * Snapshot.
 */

/** Each Worker by name, with the keys its Condition names for what the Instance holds: `''` for the one Worker of a kind other than `each`. */
export const wanted = (
  workers: Readonly<Record<string, WorkerDefinition>>,
  held: AnyHeld,
): ReadonlyArray<readonly [name: string, keys: ReadonlyArray<string>]> =>
  Object.entries(workers).map(([name, worker]) => [name, worker.keys(held)]);

/** One Worker the data asks for at an Instance: its name, and the key it runs for if it is one of `each`. */
export interface WantedWorker {
  readonly name: string;
  readonly key?: string;
}

/** The Workers an Instance's data asks for, one per key, as a tool reads them. */
export const workersOf = (
  definition: ActorDefinition,
  instance: Instance,
): ReadonlyArray<WantedWorker> =>
  wanted(definition.workers, heldOf(definition, instance)).flatMap(
    ([name, keys]) =>
      definition.workers[name]!.kind === 'each'
        ? keys.map((key) => ({ name, key }))
        : keys.map(() => ({ name })),
  );
