import {
  makeStep,
  type Step,
  type VersionTable,
} from './shared/steps/index.js';
import type {
  NameOf,
  NextNumber,
  Previous,
  Split,
} from './shared/versions/index.js';

type Load<Base extends string, N extends number> = () => Promise<{
  readonly default: Step<NameOf<Base, N>, NameOf<Base, NextNumber<N>>>;
}>;

type NoneFrom<N extends number> = N extends 0
  ? unknown
  : { readonly [K in `v${N}`]?: never } & NoneFrom<Previous<N>>;

/** The steps from `v<N>` back to any older version, with no gap. */
type StepsFrom<Base extends string, N extends number> = N extends 0
  ? unknown
  : | NoneFrom<N>
    | ({ readonly [K in `v${N}`]: Load<Base, N> } & StepsFrom<
        Base,
        Previous<N>
      >);

type Steps<Name extends string> =
  Split<Name> extends {
    readonly base: infer Base extends string;
    readonly version: infer N extends number;
  }
    ? StepsFrom<Base, Previous<N>>
    : never;

type LoadAny = () => Promise<{ readonly default: Step }>;

/** A table's current version, and the steps that bring older ones to it. */
export interface Migrations<Name extends string = string> {
  readonly table: VersionTable<Name>;
  readonly steps: Readonly<Record<string, LoadAny>>;
}

const make = <Name extends string>(
  table: VersionTable<Name>,
  ...steps: Split<Name>['version'] extends 1 ? [] : [steps: Steps<Name>]
): Migrations<Name> =>
  Object.freeze({
    table,
    steps: Object.freeze({ ...(steps[0] as Migrations['steps'] | undefined) }),
  });

export const Migrations = {
  /**
   * All that a table's setup needs: its current version, and a step from each
   * older version it still supports.
   *
   * `v3: () => import('./v3/to-v4.ts')` is the step from v3 to v4, a file whose
   * default export `Migrations.step` made. Steps run up to the current version
   * without a gap. To drop the support of the oldest version, delete its line.
   */
  make,
  /**
   * One step: what each row of `from` becomes in `to`, the version after it.
   *
   * A mapping function may read anything else in `from`. It writes nothing:
   * the rows it gives back are written for it.
   */
  step: makeStep,
} as const;
