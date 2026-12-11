import type { Context, Layer } from 'effect';
import { Effect } from 'effect';
import {
  each,
  under as underCatalog,
  type Catalog,
  type Each,
  type EachGroups,
  type Group,
  type LevelOf,
  type ShapedByItsList,
  type UnderOptions,
} from '../../shared/tree/index.js';
import {
  makeIDBDatabase,
  type IDBConnection,
} from '../shared/database/index.js';

/*
 * Every IndexedDB database an app keeps, listed in one place: the database
 * tree (`db/tree`) over this browser's IndexedDB.
 */

export type IDBEach<
  Names extends string = string,
  Groups extends EachGroups = EachGroups,
> = Each<Names, Groups>;

export type IDBGroups = EachGroups;

/** A group of a level: one copy per id. */
export type IDBGroup<E> = Group<E, IDBConnection>;

export interface IDBUnderOptions extends UnderOptions {
  readonly indexedDB?: IDBFactory;
}

/** The databases of a list, or of one copy of a group: `IDBLevel<typeof Databases.list.groups.account>`. */
export type IDBLevel<E extends IDBEach> = LevelOf<E, IDBConnection>;

const factoryOf = (options: IDBUnderOptions) =>
  Effect.suspend(() => {
    const factory = options.indexedDB ?? globalThis.indexedDB;
    return factory === undefined
      ? Effect.fail(new Error('IndexedDB is not available in this environment'))
      : Effect.succeed(factory);
  });

// Connections this package opens close themselves on the version change a
// delete raises. One that does not, such as another tab on an older build,
// blocks the delete: it fails then rather than waiting for that tab, and the
// browser still deletes the database once the tab lets it go.
const deleteDatabase = (factory: IDBFactory, name: string) =>
  Effect.callback<void, unknown>((resume) => {
    const request = factory.deleteDatabase(name);
    request.onsuccess = () => resume(Effect.void);
    request.onerror = () => resume(Effect.fail(request.error));
    request.onblocked = () =>
      resume(
        Effect.fail(
          new Error(
            `IndexedDB database "${name}" is held open elsewhere, so it is deleted once that lets it go`,
          ),
        ),
      );
  });

const catalogOf = (options: IDBUnderOptions): Catalog<IDBConnection> => ({
  kind: 'IndexedDB',
  connect: (databaseName) =>
    makeIDBDatabase({
      databaseName,
      ...(options.indexedDB && { indexedDB: options.indexedDB }),
    }),
  names: Effect.gen(function* () {
    const factory = yield* factoryOf(options);
    const databases = yield* Effect.tryPromise({
      try: () => factory.databases(),
      catch: (cause) => cause,
    });
    return databases.flatMap(({ name }) => (name === undefined ? [] : [name]));
  }),
  remove: (name) =>
    factoryOf(options).pipe(
      Effect.flatMap((factory) => deleteDatabase(factory, name)),
    ),
});

export { each };

/** Every database an app keeps, in one list: `IDB.databases(['device'], { account: IDB.each(['saved']) })`. */
export const databases = each;

/**
 * The Layer of a Service whose static `list` is an app's databases, every
 * one named under `root`: `IDB.under(Databases, 'connect')`.
 */
export const under = <
  S extends Context.Key<any, any> & { readonly list: IDBEach },
>(
  service: S & ShapedByItsList<S, IDBConnection>,
  root: string,
  options: IDBUnderOptions = {},
): Layer.Layer<Context.Service.Identifier<S>> =>
  underCatalog(catalogOf(options), service, root, options);
