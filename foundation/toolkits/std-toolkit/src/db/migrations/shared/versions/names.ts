type Repeat<
  N extends number,
  T extends readonly 0[] = [],
> = T['length'] extends N ? T : Repeat<N, readonly [...T, 0]>;

export type NextNumber<N extends number> = [
  ...Repeat<N>,
  0,
]['length'] extends infer L extends number
  ? L
  : never;

export type Previous<N extends number> =
  Repeat<N> extends readonly [0, ...infer Rest] ? Rest['length'] : never;

/** The table name and version number in the name a version goes by. */
export type Split<Name extends string> =
  Name extends `${infer Base}@v${infer N extends number}`
    ? { readonly base: Base; readonly version: N }
    : { readonly base: Name; readonly version: 1 };

/** The name version `N` of the table `Base` goes by. */
export type NameOf<Base extends string, N extends number> = N extends 1
  ? Base
  : `${Base}@v${N}`;

/** The name the version after this one goes by. */
export type NextVersion<Name extends string> =
  Split<Name> extends {
    readonly base: infer Base extends string;
    readonly version: infer N extends number;
  }
    ? NameOf<Base, NextNumber<N>>
    : never;
