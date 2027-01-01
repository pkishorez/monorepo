import { labelOf } from '../act.ts';
import { canHappen, factsAfter, partId, refusal, stateIds } from './flow.ts';
import type {
  Facts,
  Flow,
  Flows,
  Group,
  Opening,
  Path,
  States,
  Step,
} from './flow.ts';

interface Holding {
  readonly flows: Flows;
}

/** One way to open the app, as plain data. */
export interface ListedOpening {
  readonly id: string;
  readonly name: string;
  /** What is there as it opens, in words: `Ada signed in, one Computer`. */
  readonly starts?: string | null;
  readonly at: string;
  readonly gives: ReadonlyArray<string>;
  /** What it does, each act in words. */
  readonly do: ReadonlyArray<string>;
}

/** One Step a story can be made of, as plain data. */
export interface ListedStep extends Required<Facts> {
  readonly id: string;
  readonly name: string;
  readonly about: string | null;
  readonly from: string;
  readonly to: string;
  /** What it does, each act in words. */
  readonly do: ReadonlyArray<string>;
  /** The places in `do` of the acts that only wait to see something; none when it has none. */
  readonly waits?: ReadonlyArray<number>;
}

/** One Flow, a component's states, or a group of them, as plain data: `parent` is the id of the group it is in. */
export interface ListedFlow {
  readonly id: string;
  readonly kind: 'group' | 'flow' | 'states';
  readonly name: string;
  readonly depth: number;
  readonly parent: string | null;
  /** The ids of its opening and its Steps, or of a component's states: none for a group. */
  readonly story: ReadonlyArray<string>;
  /** Of a component's states only: their names, in order. */
  readonly states?: ReadonlyArray<string>;
  /** Of a Flow on the happy path only, made with `Flow.happy`. */
  readonly isHappy?: boolean;
}

/** Everything a world's flows hold: the named ones, and what others can be made of. */
export interface Listed {
  readonly flows: ReadonlyArray<ListedFlow>;
  readonly openings: ReadonlyArray<ListedOpening>;
  readonly steps: ReadonlyArray<ListedStep>;
}

interface Found {
  readonly listed: ListedFlow;
  readonly flow: Flow | States | null;
}

const storyOf = (one: Flow | States | Group): ReadonlyArray<string> => {
  switch (one._tag) {
    case 'Group':
      return [];
    case 'States':
      return stateIds(one);
    case 'Flow':
      return one.path.map(partId);
  }
};

const KINDS = { Flow: 'flow', States: 'states', Group: 'group' } as const;

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const checkedId = (id: string) => {
  if (!ID.test(id))
    throw new Error(
      `[@kestack/kabuki] Flow: the id ${JSON.stringify(id)} may hold only a-z, 0-9 and single dashes`,
    );
  return id;
};

const walk = (flows: Flows, parent: ListedFlow | null): ReadonlyArray<Found> =>
  Object.entries(flows).flatMap(([key, one]): ReadonlyArray<Found> => {
    checkedId(key);
    const listed: ListedFlow = {
      id: parent === null ? key : `${parent.id}/${key}`,
      kind: KINDS[one._tag],
      name: one.name,
      depth: parent === null ? 0 : parent.depth + 1,
      parent: parent?.id ?? null,
      story: storyOf(one),
      ...(one._tag === 'States' && {
        states: one.states.map(({ name }) => name),
      }),
      ...(one._tag === 'Flow' && one.isHappy && { isHappy: true }),
    };
    return one._tag === 'Group'
      ? [{ listed, flow: null }, ...walk(one.flows, listed)]
      : [{ listed, flow: one }];
  });

const keep = <A>(
  all: Map<string, A>,
  id: string,
  one: A,
  signature: (one: A) => string,
) => {
  const before = all.get(id);
  if (before !== undefined && signature(before) !== signature(one))
    throw new Error(
      `[@kestack/kabuki] Flow: two different ones have the id ${id}: give one of them another name`,
    );
  if (before === undefined) all.set(id, one);
};

const openingSignature = ({ starts, at, url, see, gives, do: acts }: Opening) =>
  JSON.stringify([starts, at.name, url, see, gives, acts]);

const stepSignature = ({
  about,
  to,
  see,
  needs,
  unless,
  gives,
  ends,
  do: acts,
}: Step) =>
  JSON.stringify([about, to.name, see, needs, unless, gives, ends, acts]);

const waitsIn = (acts: Step['do']): Pick<ListedStep, 'waits'> => {
  const waits = acts.flatMap(({ _tag }, act) =>
    _tag === 'WaitFor' ? [act] : [],
  );
  return waits.length === 0 ? {} : { waits };
};

const partsOf = (found: ReadonlyArray<Found>) => {
  const openings = new Map<string, Opening>();
  const steps = new Map<string, Step>();
  for (const { flow } of found) {
    if (flow?._tag !== 'Flow') continue;
    for (const part of flow.path)
      if (part._tag === 'Opening')
        keep(openings, partId(part), part, openingSignature);
      else keep(steps, partId(part), part, stepSignature);
  }
  return { openings, steps };
};

/** Every Flow, component's states and group of a world, and every opening and Step they are made of, each once. */
export const list = ({ flows }: Holding): Listed => {
  const found = walk(flows, null);
  const { openings, steps } = partsOf(found);
  return {
    flows: found.map(({ listed }) => listed),
    openings: [...openings].map(
      ([id, { name, starts, at, gives, do: acts }]) => ({
        id,
        name,
        starts,
        at: at.name,
        gives,
        do: acts.map(labelOf),
      }),
    ),
    steps: [...steps].map(
      ([
        id,
        { name, about, from, to, needs, unless, gives, ends, do: acts },
      ]) => ({
        id,
        name,
        about,
        from: from.name,
        to: to.name,
        needs,
        unless,
        gives,
        ends,
        do: acts.map(labelOf),
        ...waitsIn(acts),
      }),
    ),
  };
};

/** The ids of the Flows and component states an id stands for: its own, all of a group's, or, with no id, every one. */
export const under = (
  { flows }: Pick<Listed, 'flows'>,
  id: string | null,
): ReadonlyArray<string> =>
  flows
    .filter(
      (one) =>
        one.kind !== 'group' &&
        (id === null || one.id === id || one.id.startsWith(`${id}/`)),
    )
    .map((one) => one.id);

/**
 * What a story of these ids may go on with: an opening while it has none, then
 * every Step that may happen where it is.
 */
export const following = (
  { openings, steps }: Pick<Listed, 'openings' | 'steps'>,
  [first, ...rest]: ReadonlyArray<string>,
): ReadonlyArray<ListedOpening | ListedStep> => {
  if (first === undefined) return openings;
  const opening = openings.find(({ id }) => id === first);
  if (opening === undefined) return [];
  let at = opening.at;
  let facts: ReadonlySet<string> = new Set(opening.gives);
  for (const id of rest) {
    const step = steps.find((one) => one.id === id);
    if (step === undefined) return [];
    at = step.to;
    facts = factsAfter(facts, step);
  }
  return steps.filter((step) => refusal(at, facts, step) === undefined);
};

const statesIn = (found: ReadonlyArray<Found>, ids: ReadonlyArray<string>) =>
  found
    .flatMap(({ flow }) => (flow?._tag === 'States' ? [flow] : []))
    .find((one) => stateIds(one).join() === ids.join());

/**
 * What these ids stand for: the path an opening and Steps make, or a component's states.
 *
 * It throws why they are neither.
 */
export const pathThrough = (
  { flows }: Holding,
  ids: ReadonlyArray<string>,
): Path | States => {
  const found = walk(flows, null);
  const states = statesIn(found, ids);
  if (states !== undefined) return states;
  const [first, ...rest] = ids;
  const { openings, steps } = partsOf(found);
  const opening = first === undefined ? undefined : openings.get(first);
  if (opening === undefined)
    throw new Error(`[@kestack/kabuki] Flow: no opening has the id ${first}`);
  return canHappen([
    opening,
    ...rest.map((id) => {
      const step = steps.get(id);
      if (step === undefined)
        throw new Error(`[@kestack/kabuki] Flow: no Step has the id ${id}`);
      return step;
    }),
  ]);
};
