import type { AnyActor, LiveInstance } from '../../core/index.ts';
import type { Locator, Seen } from '../locator.ts';
import { slug } from '../slug.ts';
import type { Act, ControlStep } from '../act.ts';

export interface Named {
  readonly name: string;
}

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
  /** What goes on around it, said more quietly than its name: `Claude writes a long answer`. */
  readonly about?: string;
  readonly do: ReadonlyArray<Act>;
  /** Where the app is after it, when that is elsewhere. */
  readonly to?: Place;
  /** What must be on the screen after it. */
  readonly see?: ReadonlyArray<Seen>;
}

/**
 * Where the app is, read from one of its Actors.
 *
 * A Step starts from one, and ends in one.
 */
export interface Place {
  readonly _tag: 'Place';
  readonly name: string;
  readonly actor: AnyActor;
  readonly is: (instance: LiveInstance<any>) => boolean;
  /** One whole interaction that starts here, and ends here or, with `to`, elsewhere. */
  step(name: string, doing: Doing): Step;
}

export interface Step extends Required<Facts> {
  readonly _tag: 'Step';
  readonly name: string;
  readonly about: string | null;
  readonly from: Place;
  readonly to: Place;
  readonly do: ReadonlyArray<Act>;
  readonly see: ReadonlyArray<Seen>;
}

/** One way the app is opened, and where it then is. */
export interface Opening {
  readonly _tag: 'Opening';
  readonly name: string;
  /** What is there as it opens, in words: `Ada signed in, one Computer`. */
  readonly starts: string | null;
  readonly at: Place;
  readonly url: string | undefined;
  readonly do: ReadonlyArray<ControlStep>;
  readonly see: ReadonlyArray<Seen>;
  readonly gives: ReadonlyArray<string>;
}

/**
 * An opening and the Steps after it, in order.
 *
 * Another opening on the way opens the app anew.
 */
export type Path = readonly [Opening, ...ReadonlyArray<Opening | Step>];

export interface Flow {
  readonly _tag: 'Flow';
  readonly name: string;
  readonly path: Path;
}

/** One thing a component can look like, and how a person gets there from the state before it. */
export interface ComponentState {
  readonly _tag: 'ComponentState';
  readonly name: string;
  readonly by: readonly [Opening | Step, ...ReadonlyArray<Opening | Step>];
}

/** Every state one component can be in, in the order they are gone through. */
export interface States {
  readonly _tag: 'States';
  readonly name: string;
  /** Where the component is on the screen: all of it that is there is lit. */
  readonly of: ReadonlyArray<Locator>;
  readonly states: { readonly [id: string]: ComponentState };
  readonly path: Path;
}

/** Flows and component states that belong together, and groups of them, by their ids in the order shown. */
export interface Group {
  readonly _tag: 'Group';
  readonly name: string;
  readonly flows: Flows;
}

export type Flows = {
  readonly [id: string]: Flow | States | Group;
};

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

const place = <A extends AnyActor & Named>(
  actor: A,
  name: string,
  is: (instance: LiveInstance<A>) => boolean,
): Place => {
  const here: Place = {
    _tag: 'Place',
    name: `${name} (${actor.name})`,
    actor,
    is: is as Place['is'],
    step: (called, doing) => ({
      _tag: 'Step',
      name: called,
      about: doing.about ?? null,
      from: here,
      to: doing.to ?? here,
      do: doing.do,
      see: doing.see ?? [],
      needs: doing.needs ?? [],
      unless: doing.unless ?? [],
      gives: doing.gives ?? [],
      ends: doing.ends ?? [],
    }),
  };
  return here;
};

export const canHappen = (path: Path): Path => {
  const [opening, ...steps] = path;
  let { at, name: before } = opening;
  let facts: ReadonlySet<string> = new Set(opening.gives);
  for (const step of steps) {
    if (step._tag === 'Opening') {
      ({ at, name: before } = step);
      facts = new Set(step.gives);
      continue;
    }
    const why = refusal(at.name, facts, { ...step, from: step.from.name });
    if (why !== undefined)
      throw new Error(
        `[@kestack/kabuki] Flow: “${step.name}” cannot come after “${before}”: ${why}`,
      );
    at = step.to;
    before = step.name;
    facts = factsAfter(facts, step);
  }
  return path;
};

const opens = (
  name: string,
  options: {
    readonly at: Place;
    /** What is there as it opens, in words, said beside each Flow: `Ada signed in, one Computer`. */
    readonly starts?: string;
    readonly url?: string;
    /** Controls, run before the app starts. */
    readonly do?: ReadonlyArray<ControlStep>;
    readonly see?: ReadonlyArray<Seen>;
    readonly gives?: ReadonlyArray<string>;
  },
): Opening => ({
  _tag: 'Opening',
  name,
  starts: options.starts ?? null,
  at: options.at,
  url: options.url,
  do: options.do ?? [],
  see: options.see ?? [],
  gives: options.gives ?? [],
});

const state = (name: string, ...by: ComponentState['by']): ComponentState => ({
  _tag: 'ComponentState',
  name,
  by,
});

const states = (
  name: string,
  {
    of,
    states: all,
  }: {
    readonly of: States['of'];
    /** By their ids, each going on from the one before it or opening the app anew. */
    readonly states: States['states'];
  },
): States => {
  const [opening, ...rest] = Object.values(all).flatMap(({ by }) => by);
  if (opening?._tag !== 'Opening')
    throw new Error(
      `[@kestack/kabuki] Flow: the first state of “${name}” must begin with how the app opens`,
    );
  return {
    _tag: 'States',
    name,
    of,
    states: all,
    path: canHappen([opening, ...rest]),
  };
};

const make = (
  name: string,
  path: readonly [Opening, ...ReadonlyArray<Step>],
): Flow => ({
  _tag: 'Flow',
  name,
  path: canHappen(path),
});

const group = (name: string, flows: Flows): Group => ({
  _tag: 'Group',
  name,
  flows,
});

export const openingId = ({ name }: Opening): string => slug(name);

export const stepId = ({ from, name }: Step): string =>
  `${slug(from.name)}/${slug(name)}`;

export const partId = (part: Opening | Step): string =>
  part._tag === 'Opening' ? openingId(part) : stepId(part);

export const Written = { place, opens, make, state, states, group };
