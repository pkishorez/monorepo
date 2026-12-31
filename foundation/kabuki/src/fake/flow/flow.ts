import type { AnyActor, LiveInstance } from '../../core/index.ts';
import type { Seen } from '../locator.ts';
import type { World } from '../scene.ts';
import { slug } from '../slug.ts';
import type { Act, ControlStep } from '../act.ts';

export interface Named {
  readonly name: string;
}

type Literal<Name extends string> = string extends Name ? never : Name;

/** What must hold of the story so far, and what a Step changes of it, each a short phrase. */
export interface Facts {
  /** What must have happened before it: `the chat “Plan my week”`. */
  readonly needs?: ReadonlyArray<string>;
  /** What must not be going on: `no Computer`. */
  readonly unless?: ReadonlyArray<string>;
  /** What is there after it, and was not before. */
  readonly gives?: ReadonlyArray<string>;
  /** What is there no more after it. */
  readonly ends?: ReadonlyArray<string>;
}

interface Doing extends Facts {
  readonly do: ReadonlyArray<Act>;
  /** What must be on the screen after it. */
  readonly see?: ReadonlyArray<Seen>;
  /** What must be true of the world after it: only for what no screen shows. */
  readonly check?: (world: World) => boolean;
}

/**
 * Where the app is, read from one of its Actors.
 *
 * A Step starts from one, and ends in one.
 */
export interface Place<At extends string = string> {
  readonly _tag: 'Place';
  readonly name: At;
  readonly actor: AnyActor;
  readonly is: (instance: LiveInstance<any>) => boolean;
  /** One whole interaction that starts here, and ends here or, with `to`, elsewhere. */
  step(name: string, doing: Doing): Step<At, At>;
  step<To extends string>(
    name: string,
    doing: Doing & { readonly to: Place<To> },
  ): Step<At, To>;
}

export interface Step<
  From extends string = string,
  To extends string = string,
> extends Required<Facts> {
  readonly _tag: 'Step';
  readonly name: string;
  readonly from: Place<From>;
  readonly to: Place<To>;
  readonly do: ReadonlyArray<Act>;
  readonly see: ReadonlyArray<Seen>;
  readonly check: ((world: World) => boolean) | undefined;
}

/** One way the app is opened, and where it then is. */
export interface Opening<At extends string = string> {
  readonly _tag: 'Opening';
  readonly name: string;
  readonly at: Place<At>;
  readonly url: string | undefined;
  readonly do: ReadonlyArray<ControlStep>;
  readonly see: ReadonlyArray<Seen>;
  readonly gives: ReadonlyArray<string>;
}

/**
 * An opening and the Steps after it.
 *
 * It never changes: `next` gives a longer one.
 */
export interface Path<At extends string = string> {
  readonly opening: Opening;
  readonly steps: ReadonlyArray<Step>;
  readonly at: Place<At>;
  readonly facts: ReadonlySet<string>;
  /** The same path with one more Step, which must start where this path is. */
  next<To extends string>(step: Step<At, To>): Path<To>;
}

export interface Flow {
  readonly _tag: 'Flow';
  readonly name: string;
  readonly path: Path<any>;
}

/** Flows that belong together, and groups of them, by their ids in the order shown. */
export interface Group {
  readonly _tag: 'Group';
  readonly name: string;
  /** One sentence on what they show. */
  readonly about: string;
  readonly flows: Flows;
}

export type Flows = { readonly [id: string]: Flow | Group };

/** What the rule of `refusal` reads of a Step: the same whether it is written here or was sent. */
export interface Follows extends Required<Facts> {
  readonly from: string;
}

export const refusal = (
  at: string,
  facts: ReadonlySet<string>,
  step: Follows,
): string | undefined => {
  if (step.from !== at) return `it starts from ${step.from}, not from ${at}`;
  const missing = [...step.needs, ...step.ends].find(
    (fact) => !facts.has(fact),
  );
  if (missing !== undefined) return `it needs ${missing}`;
  const against = step.unless.find((fact) => facts.has(fact));
  if (against !== undefined) return `it cannot be while there is ${against}`;
  const already = step.gives.find(
    (fact) => facts.has(fact) && !step.ends.includes(fact),
  );
  return already === undefined ? undefined : `there is ${already} already`;
};

export const factsAfter = (
  facts: ReadonlySet<string>,
  { gives, ends }: Pick<Required<Facts>, 'gives' | 'ends'>,
): ReadonlySet<string> =>
  new Set([...[...facts].filter((fact) => !ends.includes(fact)), ...gives]);

const place = <A extends AnyActor & Named, const Name extends string>(
  actor: A,
  name: Literal<Name>,
  is: (instance: LiveInstance<A>) => boolean,
): Place<`${Name} (${A['name']})`> => {
  type At = `${Name} (${A['name']})`;
  const here: Place<At> = {
    _tag: 'Place',
    name: `${name} (${actor.name})` as At,
    actor,
    is: is as Place['is'],
    step: (called: string, doing: Doing & { readonly to?: Place<any> }) => ({
      _tag: 'Step' as const,
      name: called,
      from: here,
      to: doing.to ?? here,
      do: doing.do,
      see: doing.see ?? [],
      check: doing.check,
      needs: doing.needs ?? [],
      unless: doing.unless ?? [],
      gives: doing.gives ?? [],
      ends: doing.ends ?? [],
    }),
  };
  return here;
};

const pathOf = <At extends string>(
  opening: Opening,
  steps: ReadonlyArray<Step>,
  at: Place<At>,
  facts: ReadonlySet<string>,
): Path<At> => ({
  opening,
  steps,
  at,
  facts,
  next: (step) => {
    const why = refusal(at.name, facts, { ...step, from: step.from.name });
    if (why !== undefined)
      throw new Error(
        `[@kestack/kabuki] Flow: “${step.name}” cannot come after “${(steps.at(-1) ?? opening).name}”: ${why}`,
      );
    return pathOf(opening, [...steps, step], step.to, factsAfter(facts, step));
  },
});

export const startOf = <At extends string>(opening: Opening<At>): Path<At> =>
  pathOf(opening, [], opening.at, new Set(opening.gives));

const opens = <At extends string>(
  name: string,
  options: {
    readonly at: Place<At>;
    readonly url?: string;
    /** Controls, run before the app starts. */
    readonly do?: ReadonlyArray<ControlStep>;
    readonly see?: ReadonlyArray<Seen>;
    readonly gives?: ReadonlyArray<string>;
  },
): Path<At> => {
  return startOf({
    _tag: 'Opening',
    name,
    at: options.at,
    url: options.url,
    do: options.do ?? [],
    see: options.see ?? [],
    gives: options.gives ?? [],
  });
};

const make = (name: string, path: Path<any>): Flow => ({
  _tag: 'Flow',
  name,
  path,
});

const group = (name: string, about: string, flows: Flows): Group => ({
  _tag: 'Group',
  name,
  about,
  flows,
});

export const openingId = ({ name }: Opening): string => slug(name);

export const stepId = ({ from, name }: Step): string =>
  `${slug(from.name)}/${slug(name)}`;

export const Written = { place, opens, make, group };
