import type {
  ActorOf,
  AnyActor,
  KidsIn,
  LiveInstance,
  Types,
} from '../../core/index.ts';
import type { Seen } from '../locator.ts';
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

/** An opening and the Steps after it, in order. */
export type Path = readonly [Opening, ...ReadonlyArray<Step>];

export interface Flow {
  readonly _tag: 'Flow';
  readonly name: string;
  readonly path: Path;
  /** Whether all goes well in it, the way most people take. */
  readonly isHappy: boolean;
}

type Slots<A> = KidsIn<A, Types<A>['state']['_tag']>;

type Alone<A> = {
  [K in keyof Slots<A>]: Slots<A>[K] extends { readonly each: Function }
    ? never
    : K;
}[keyof Slots<A>];

/** What an Actor holds in one state, where that differs from how the app opened. */
export interface Look<A> {
  readonly model?: Partial<Types<A>['model']>;
  readonly state?: Types<A>['state'];
  readonly props?: Partial<Types<A>['props']>;
  /** The same for its Children, by their slots. */
  readonly children?: {
    readonly [K in Alone<A>]?: Look<ActorOf<Slots<A>[K]>>;
  };
}

/** One form a component can take. */
export interface ComponentState<A = any> extends Look<A> {
  readonly name: string;
}

/** One component, which is one Actor, in each form it can take, in the order they are shown. */
export interface States {
  readonly _tag: 'States';
  readonly name: string;
  readonly actor: AnyActor;
  /** How the app opens, for the Actor to be there. */
  readonly at: Opening;
  readonly states: ReadonlyArray<ComponentState>;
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

const states = <A extends AnyActor & Named>(
  name: string,
  actor: A,
  {
    at,
    states: all,
  }: {
    readonly at: Opening;
    readonly states: ReadonlyArray<ComponentState<A>>;
  },
): States => {
  const ids = all.map((one) => slug(one.name));
  if (all.length === 0 || new Set(ids).size < ids.length)
    throw new Error(
      `[@kestack/kabuki] Flow: “${name}” needs states, each with a name of its own`,
    );
  return { _tag: 'States', name, actor, at, states: all };
};

const make = (name: string, path: Path): Flow => ({
  _tag: 'Flow',
  name,
  path: canHappen(path),
  isHappy: false,
});

const happy = (name: string, path: Path): Flow => ({
  ...make(name, path),
  isHappy: true,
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

export const stateIds = ({ name, states }: States): ReadonlyArray<string> =>
  states.map((state) => `${slug(name)}/${slug(state.name)}`);

export const Written = { place, opens, make, happy, states, group };
