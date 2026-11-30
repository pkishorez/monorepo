import { Context, Effect, Layer } from 'effect';
import type {
  AnyReplica,
  Bound,
  IdsOf,
  NeedsOf,
  Uses,
} from '../shared/define/index.js';
import { Store, type StoreShape } from '../shared/store/index.js';
import { openInstance, type Instance } from './shared/instance/index.js';
import { Mutation, Read, type MakeRead } from './read/index.js';
import { OnOutdated } from './shared/instance/sync/index.js';

/*
 * The engine: what makes a Replica run.
 *
 * 1. Bind    `Replicas.layer` binds Replicas to a Store for as long as its
 *            Layer lives: each `at` then opens an Instance, made on first
 *            use, with what the app's Layer gave its Gate and Strategies.
 *            A Replica bound again while the last binding lives, as a
 *            remount does, uses the newest until it goes.
 * 2. Read    `Replica.read` is a live query over Instances' Collections,
 *            read through an Actor's `data`.
 * 3. Write   `Replica.mutation` is an optimistic action whose answer is
 *            kept in the Instances it changed.
 */

// 1. Bind
const bind = (
  replica: AnyReplica,
  store: StoreShape,
  context: Context.Context<any>,
) =>
  Effect.sync(() => {
    const instances = new Map<
      string,
      { readonly instance: Instance; readonly collections: object }
    >();
    const bound: Bound = {
      at: (keyText) => {
        let found = instances.get(keyText);
        if (found === undefined) {
          const opened = openInstance({
            replica,
            keyText,
            store,
            context,
            forget: () => {
              if (instances.get(keyText) === opened) instances.delete(keyText);
            },
          });
          found = opened;
          instances.set(keyText, found);
        }
        return found.collections;
      },
    };
    // On top of any binding still alive, as a Layer built again before the
    // last one is gone does; the one before it comes back once this goes.
    const unpush = replica.binding.push(bound);
    return {
      bound,
      unbind: () => {
        unpush();
        return Promise.all(
          [...instances.values()].map(({ instance }) => instance.close()),
        );
      },
    };
  });

const bindAll = (replicas: Uses) =>
  Layer.effectContext(
    Effect.gen(function* () {
      const store = yield* Store;
      const context = yield* Effect.context<any>();
      let bound = Context.empty() as Context.Context<any>;
      for (const replica of replicas) {
        const binding = yield* Effect.acquireRelease(
          bind(replica, store, context),
          ({ unbind }) => Effect.promise(unbind),
        );
        bound = Context.add(bound, replica, binding.bound);
      }
      return bound;
    }),
  );

function layer<const Rs extends Uses>(
  replicas: Rs,
): Layer.Layer<IdsOf<Rs>, never, NeedsOf<Rs> | Store>;
function layer<const Rs extends Uses, E, RS>(
  replicas: Rs,
  store: Layer.Layer<Store, E, RS>,
): Layer.Layer<IdsOf<Rs>, E, NeedsOf<Rs> | RS>;
function layer(
  replicas: Uses,
  store?: Layer.Layer<Store, unknown, unknown>,
): Layer.Layer<any, unknown, unknown> {
  const bound = bindAll(replicas);
  return store === undefined ? bound : Layer.provide(bound, store);
}

/** Binds Replicas to a Store: `Replicas.layer([Pocket], IdbStore.make())`, or to the `Store` the app's Layer gives. */
export const Replicas = { layer };

/** A named live query over Replicas, read through an Actor's `data`. */
export const read: MakeRead = Read.make;

/** A write over Replicas: Optimistic Changes, the Backend, then what it kept. */
export const mutation = Mutation.make;

export { OnOutdated };
