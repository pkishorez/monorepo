import { labelOf } from '../act.ts';
import { canHappen, factsAfter, openingId, refusal, stepId } from './flow.ts';
import type { Facts, Flow, Flows, Opening, Path, Step } from './flow.ts';

interface Holding {
  readonly flows: Flows;
}

/** One way to open the app, as plain data. */
export interface ListedOpening {
  readonly id: string;
  readonly name: string;
  /** What is there as it opens, in words: `signed in as Ada, one Computer`. */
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
}

/** One Flow, or a group of them, as plain data: `parent` is the id of the group it is in. */
export interface ListedFlow {
  readonly id: string;
  readonly kind: 'group' | 'flow';
  readonly name: string;
  readonly depth: number;
  readonly parent: string | null;
  /** The ids of its opening and its Steps: none for a group. */
  readonly story: ReadonlyArray<string>;
}

/** Everything a world's flows hold: the named ones, and what others can be made of. */
export interface Listed {
  readonly flows: ReadonlyArray<ListedFlow>;
  readonly openings: ReadonlyArray<ListedOpening>;
  readonly steps: ReadonlyArray<ListedStep>;
}

const storyIds = ([opening, ...steps]: Path): ReadonlyArray<string> => [
  openingId(opening),
  ...steps.map(stepId),
];

interface Found {
  readonly listed: ListedFlow;
  readonly flow: Flow | null;
}

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const walk = (flows: Flows, parent: ListedFlow | null): ReadonlyArray<Found> =>
  Object.entries(flows).flatMap(([key, one]): ReadonlyArray<Found> => {
    if (!ID.test(key))
      throw new Error(
        `[@kestack/kabuki] Flow: the id ${JSON.stringify(key)} may hold only a-z, 0-9 and single dashes`,
      );
    const isFlow = one._tag === 'Flow';
    const listed: ListedFlow = {
      id: parent === null ? key : `${parent.id}/${key}`,
      kind: isFlow ? 'flow' : 'group',
      name: one.name,
      depth: parent === null ? 0 : parent.depth + 1,
      parent: parent?.id ?? null,
      story: isFlow ? storyIds(one.path) : [],
    };
    return isFlow
      ? [{ listed, flow: one }]
      : [{ listed, flow: null }, ...walk(one.flows, listed)];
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

const partsOf = (found: ReadonlyArray<Found>) => {
  const openings = new Map<string, Opening>();
  const steps = new Map<string, Step>();
  for (const { flow } of found) {
    if (flow === null) continue;
    const [opening, ...path] = flow.path;
    keep(openings, openingId(opening), opening, openingSignature);
    for (const step of path) keep(steps, stepId(step), step, stepSignature);
  }
  return { openings, steps };
};

/** Every Flow and group of a world, and every opening and Step they are made of, each once. */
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
      }),
    ),
  };
};

/** The ids of the Flows an id stands for: a Flow's own, all of a group's, or, with no id, every one. */
export const under = (
  { flows }: Pick<Listed, 'flows'>,
  id: string | null,
): ReadonlyArray<string> =>
  flows
    .filter(
      (one) =>
        one.kind === 'flow' &&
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

/** The path these ids of an opening and Steps make, or why they make none. */
export const pathThrough = (
  { flows }: Holding,
  [first, ...rest]: ReadonlyArray<string>,
): Path => {
  const { openings, steps } = partsOf(walk(flows, null));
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
