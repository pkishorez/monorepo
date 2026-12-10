import { Context, Effect, Exit, Layer } from 'effect';
import { makeIDBDatabase, type IDBConnection } from '../database/index.js';

/*
 * Every IndexedDB database an app keeps, listed in one place, one level at
 * a time. A level has databases of its own and groups below it, one copy of
 * the group per id: `connect:device`, then `connect:account:<id>:saved`.
 * Names are built from the list, so no one writes one by hand, and a level
 * hands the one below it only its own copy. A group keeps the ids it is
 * told to, and deletes everything else under it: every other id, and every
 * name the list no longer has. The root's own names the list drops go when
 * its Layer is built with `tidy`.
 *
 * A listed name owns its family: itself and every database named under it
 * with `/`, as a Replica Store placed at a level names its own
 * (`connect:account:a:replica/todos·c1`). What follows the `/` is the
 * owner's to name, `:` included, so it is never read as a level.
 */

const SEPARATOR = ':';
const FAMILY = '/';

export interface IDBEach<
  Names extends string = string,
  Groups extends IDBGroups = IDBGroups,
> {
  readonly _tag: 'IDBEach';
  readonly names: ReadonlyArray<Names>;
  readonly groups: Groups;
}

export interface IDBGroups {
  readonly [kind: string]: IDBEach<string, IDBGroups>;
}

type LevelOf<E> =
  E extends IDBEach<infer Names, infer Groups> ? Level<Names, Groups> : never;

/** One copy of a group: its databases by name, and the groups below it. */
type Level<Names extends string, Groups extends IDBGroups> = {
  readonly database: (name: Names) => IDBConnection;
  /**
   * The full name of one of its databases, for code that names its own
   * databases under it, as `IdbStore.make({ name: level.nameOf('replica') })`
   * does: they are that name's family, so `keep` and `tidy` leave them be.
   */
  readonly nameOf: (name: Names) => string;
} & { readonly [Kind in keyof Groups]: IDBGroup<Groups[Kind]> };

/** A group of a level: one copy per id. */
export interface IDBGroup<E> {
  /** The copy of one id. */
  readonly at: (id: string) => LevelOf<E>;
  /**
   * Deletes every id not in `keep`, with everything under it, and every
   * database under a kept id that the list no longer names. It answers the
   * names it deleted. The caller says what it keeps, never what it drops,
   * so a database no one remembers still goes.
   */
  readonly keep: (
    ids: ReadonlyArray<string>,
  ) => Effect.Effect<ReadonlyArray<string>, unknown>;
}

export interface IDBUnderOptions {
  readonly indexedDB?: IDBFactory;
  /**
   * Empty the root first: every database under it deleted, listed or not,
   * so whatever runs on it starts with nothing, as a test or a Story does.
   * One it cannot delete is a defect.
   */
  readonly fresh?: boolean;
  /**
   * Tidy the root as the Layer is built: the database named `root` itself
   * and every one under it that the list does not name, such as one a past
   * release kept, deleted. One it cannot delete is left for the next build.
   */
  readonly tidy?: boolean;
}

/** The databases of a list, or of one copy of a group: `IDBLevel<typeof Databases.list.groups.account>`. */
export type IDBLevel<E extends IDBEach> = LevelOf<E>;

const part = (value: string, what: string) => {
  if (value === '' || value.includes(SEPARATOR) || value.includes(FAMILY))
    throw new Error(
      `An IndexedDB ${what} must not be empty or hold "${SEPARATOR}" or "${FAMILY}": "${value}"`,
    );
  return value;
};

const RESERVED = ['database', 'nameOf', '__proto__'];

const checked = <E extends IDBEach>(each: E): E => {
  for (const name of each.names) part(name, 'database name');
  for (const kind of Object.keys(each.groups)) {
    part(kind, 'group');
    if (RESERVED.includes(kind))
      throw new Error(`An IndexedDB group cannot be named "${kind}"`);
  }
  return each;
};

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

const deleteWhere = (
  options: IDBUnderOptions,
  doomed: (name: string) => boolean,
) =>
  Effect.gen(function* () {
    const factory = yield* factoryOf(options);
    const databases = yield* Effect.tryPromise({
      try: () => factory.databases(),
      catch: (cause) => cause,
    });
    const names = databases.flatMap(({ name }) =>
      name !== undefined && doomed(name) ? [name] : [],
    );
    // One that cannot be deleted does not keep the rest: each is tried, and
    // the first failure is answered once all have been.
    const exits = yield* Effect.forEach(names, (name) =>
      Effect.exit(deleteDatabase(factory, name)),
    );
    const failure = exits.find(Exit.isFailure);
    if (failure !== undefined) return yield* Effect.failCause(failure.cause);
    return names;
  });

/** The levels of a name below a prefix: its family's owner, split on `:`. */
const levelsOf = (name: string): string[] => {
  const family = name.indexOf(FAMILY);
  return (family === -1 ? name : name.slice(0, family)).split(SEPARATOR);
};

const listed = (each: IDBEach, rest: ReadonlyArray<string>): boolean => {
  const [first = '', , ...below] = rest;
  if (rest.length === 1) return each.names.includes(first);
  const group = Object.hasOwn(each.groups, first)
    ? each.groups[first]
    : undefined;
  return rest.length >= 3 && group !== undefined && listed(group, below);
};

const groupOf = (
  prefix: string,
  each: IDBEach,
  options: IDBUnderOptions,
): IDBGroup<IDBEach> => ({
  at: (id) =>
    levelOf(`${prefix}${SEPARATOR}${part(id, 'id')}`, each, options) as never,
  keep: (ids) => {
    const kept = new Set(ids);
    const under = `${prefix}${SEPARATOR}`;
    return deleteWhere(options, (name) => {
      if (!name.startsWith(under)) return false;
      const [id = '', ...rest] = levelsOf(name.slice(under.length));
      return !kept.has(id) || !listed(each, rest);
    });
  },
});

const levelOf = (
  prefix: string,
  each: IDBEach,
  options: IDBUnderOptions,
): Level<string, IDBGroups> => {
  const nameOf = (name: string) => {
    if (!each.names.includes(name))
      throw new Error(`IndexedDB database "${name}" is not in the list`);
    return `${prefix}${SEPARATOR}${name}`;
  };
  const level: Record<string, unknown> = {
    database: (name: string) =>
      makeIDBDatabase({
        databaseName: nameOf(name),
        ...(options.indexedDB && { indexedDB: options.indexedDB }),
      }),
    nameOf,
  };
  for (const [kind, group] of Object.entries(each.groups))
    level[kind] = groupOf(`${prefix}${SEPARATOR}${kind}`, group, options);
  return level as Level<string, IDBGroups>;
};

/** A group of databases with one copy per id: `IDB.each(['saved'], { computer: … })`. */
export const each = <
  const Names extends string,
  const Groups extends IDBGroups = {},
>(
  names: ReadonlyArray<Names>,
  groups: Groups = {} as Groups,
): IDBEach<Names, Groups> => checked({ _tag: 'IDBEach', names, groups });

/** Every database an app keeps, in one list: `IDB.databases(['device'], { account: IDB.each(['saved']) })`. */
export const databases = each;

/**
 * The Layer of a Service whose static `list` is an app's databases, every
 * one named under `root`: `IDB.under(Databases, 'connect')`.
 */
type ShapedByItsList<S extends { readonly list: IDBEach }> = [
  Context.Service.Shape<S>,
] extends [LevelOf<S['list']>]
  ? [LevelOf<S['list']>] extends [Context.Service.Shape<S>]
    ? unknown
    : { readonly 'its shape must be IDBLevel<typeof list>': never }
  : { readonly 'its shape must be IDBLevel<typeof list>': never };

export const under = <
  S extends Context.Key<any, any> & { readonly list: IDBEach },
>(
  service: S & ShapedByItsList<S>,
  root: string,
  options: IDBUnderOptions = {},
): Layer.Layer<Context.Service.Identifier<S>> => {
  const key = service as unknown as Context.Key<
    Context.Service.Identifier<S>,
    unknown
  >;
  const level = levelOf(part(root, 'root'), service.list, options);
  const under = `${root}${SEPARATOR}`;
  if (options.fresh)
    return Layer.effect(
      key,
      deleteWhere(
        options,
        (name) => name === root || name.startsWith(under),
      ).pipe(Effect.as(level), Effect.orDie),
    );
  if (options.tidy)
    return Layer.effect(
      key,
      deleteWhere(
        options,
        (name) =>
          name === root ||
          (name.startsWith(under) &&
            !listed(service.list, levelsOf(name.slice(under.length)))),
      ).pipe(Effect.ignore, Effect.as(level)),
    );
  return Layer.succeed(key, level);
};
