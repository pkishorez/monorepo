import type { Context } from 'effect';
import { Effect, Exit, Layer } from 'effect';

/*
 * Every database an app keeps, listed in one place, one level at a time,
 * wherever the databases live: IndexedDB, or SQLite files on OPFS. A level
 * has databases of its own and groups below it, one copy of the group per
 * id: `connect:device`, then `connect:account:<id>:saved`. Names are built
 * from the list, so no one writes one by hand, and a level hands the one
 * below it only its own copy. A group keeps the ids it is told to, and
 * deletes everything else under it: every other id, and every name the
 * list no longer has. The root's own names the list drops go when its
 * Layer is built with `tidy`.
 *
 * A listed name owns its family: itself and every database named under it
 * with `/`, as a Replica Store placed at a level names its own
 * (`connect:account:a:replica/todos·c1`). What follows the `/` is the
 * owner's to name, `:` included, so it is never read as a level.
 *
 * A Catalog is where the databases live: it opens one by name, lists every
 * name it holds and deletes one.
 */

const SEPARATOR = ':';
const FAMILY = '/';

/** Where a tree's databases live: `connect` opens one, `names` lists them all, `remove` deletes one. */
export interface Catalog<Connection> {
  /** What the catalog is, for errors: `IndexedDB`. */
  readonly kind: string;
  readonly connect: (name: string) => Connection;
  readonly names: Effect.Effect<ReadonlyArray<string>, unknown>;
  readonly remove: (name: string) => Effect.Effect<void, unknown>;
}

export interface Each<
  Names extends string = string,
  Groups extends EachGroups = EachGroups,
> {
  readonly _tag: 'Each';
  readonly names: ReadonlyArray<Names>;
  readonly groups: Groups;
}

export interface EachGroups {
  readonly [kind: string]: Each<string, EachGroups>;
}

/** One copy of a group: its databases by name, and the groups below it. */
export type Level<
  Names extends string,
  Groups extends EachGroups,
  Connection,
> = {
  readonly database: (name: Names) => Connection;
  /**
   * The full name of one of its databases, for code that names its own
   * databases under it, as `IdbStore.make({ name: level.nameOf('replica') })`
   * does: they are that name's family, so `keep` and `tidy` leave them be.
   */
  readonly nameOf: (name: Names) => string;
} & { readonly [Kind in keyof Groups]: Group<Groups[Kind], Connection> };

/** The level of a list, or of one copy of a group, opening `Connection`s. */
export type LevelOf<E, Connection> =
  E extends Each<infer Names, infer Groups>
    ? Level<Names, Groups, Connection>
    : never;

/** A group of a level: one copy per id. */
export interface Group<E, Connection> {
  /** The copy of one id. */
  readonly at: (id: string) => LevelOf<E, Connection>;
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

export interface UnderOptions {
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

const part = (value: string, what: string) => {
  if (value === '' || value.includes(SEPARATOR) || value.includes(FAMILY))
    throw new Error(
      `A database ${what} must not be empty or hold "${SEPARATOR}" or "${FAMILY}": "${value}"`,
    );
  return value;
};

const RESERVED = ['database', 'nameOf', '__proto__'];

const checked = <E extends Each>(each: E): E => {
  for (const name of each.names) part(name, 'name');
  for (const kind of Object.keys(each.groups)) {
    part(kind, 'group');
    if (RESERVED.includes(kind))
      throw new Error(`A database group cannot be named "${kind}"`);
  }
  return each;
};

const deleteWhere = <C>(
  catalog: Catalog<C>,
  doomed: (name: string) => boolean,
) =>
  Effect.gen(function* () {
    const names = (yield* catalog.names).filter(doomed);
    // One that cannot be deleted does not keep the rest: each is tried, and
    // the first failure is answered once all have been.
    const exits = yield* Effect.forEach(names, (name) =>
      Effect.exit(catalog.remove(name)),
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

const listed = (each: Each, rest: ReadonlyArray<string>): boolean => {
  const [first = '', , ...below] = rest;
  if (rest.length === 1) return each.names.includes(first);
  const group = Object.hasOwn(each.groups, first)
    ? each.groups[first]
    : undefined;
  return rest.length >= 3 && group !== undefined && listed(group, below);
};

const groupOf = <C>(
  prefix: string,
  each: Each,
  catalog: Catalog<C>,
): Group<Each, C> => ({
  at: (id) =>
    levelOf(`${prefix}${SEPARATOR}${part(id, 'id')}`, each, catalog) as never,
  keep: (ids) => {
    const kept = new Set(ids);
    const under = `${prefix}${SEPARATOR}`;
    return deleteWhere(catalog, (name) => {
      if (!name.startsWith(under)) return false;
      const [id = '', ...rest] = levelsOf(name.slice(under.length));
      return !kept.has(id) || !listed(each, rest);
    });
  },
});

const levelOf = <C>(
  prefix: string,
  each: Each,
  catalog: Catalog<C>,
): Level<string, EachGroups, C> => {
  const nameOf = (name: string) => {
    if (!each.names.includes(name))
      throw new Error(`${catalog.kind} database "${name}" is not in the list`);
    return `${prefix}${SEPARATOR}${name}`;
  };
  const level: Record<string, unknown> = {
    database: (name: string) => catalog.connect(nameOf(name)),
    nameOf,
  };
  for (const [kind, group] of Object.entries(each.groups))
    level[kind] = groupOf(`${prefix}${SEPARATOR}${kind}`, group, catalog);
  return level as Level<string, EachGroups, C>;
};

/** A group of databases with one copy per id: `each(['saved'], { computer: … })`. */
export const each = <
  const Names extends string,
  const Groups extends EachGroups = {},
>(
  names: ReadonlyArray<Names>,
  groups: Groups = {} as Groups,
): Each<Names, Groups> => checked({ _tag: 'Each', names, groups });

/** The shape check `under` puts on a Service: its shape is the level of its `list`. */
export type ShapedByItsList<S extends { readonly list: Each }, Connection> = [
  Context.Service.Shape<S>,
] extends [LevelOf<S['list'], Connection>]
  ? [LevelOf<S['list'], Connection>] extends [Context.Service.Shape<S>]
    ? unknown
    : { readonly 'its shape must be the level of its list': never }
  : { readonly 'its shape must be the level of its list': never };

/**
 * The Layer of a Service whose static `list` is an app's databases, every
 * one named under `root` in `catalog`.
 */
export const under = <
  S extends Context.Key<any, any> & { readonly list: Each },
  Connection,
>(
  catalog: Catalog<Connection>,
  service: S,
  root: string,
  options: UnderOptions = {},
): Layer.Layer<Context.Service.Identifier<S>> => {
  const key = service as unknown as Context.Key<
    Context.Service.Identifier<S>,
    unknown
  >;
  const level = levelOf(part(root, 'root'), service.list, catalog);
  const under = `${root}${SEPARATOR}`;
  if (options.fresh)
    return Layer.effect(
      key,
      deleteWhere(
        catalog,
        (name) => name === root || name.startsWith(under),
      ).pipe(Effect.as(level), Effect.orDie),
    );
  if (options.tidy)
    return Layer.effect(
      key,
      deleteWhere(
        catalog,
        (name) =>
          name === root ||
          (name.startsWith(under) &&
            !listed(service.list, levelsOf(name.slice(under.length)))),
      ).pipe(Effect.ignore, Effect.as(level)),
    );
  return Layer.succeed(key, level);
};
