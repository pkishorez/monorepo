import { labelOf, signatureOf } from '../act.ts';
import type { Act } from '../act.ts';
import { factsAfter, openingId, refusal, startOf, stepId } from './flow.ts';
import type { Facts, Flow, Flows, Opening, Path, Step } from './flow.ts';

interface Holding {
  readonly flows: Flows;
}

/** One act of a listed Step, in words. */
export interface ListedAct {
  readonly label: string;
  readonly by: 'person' | 'outside' | 'time';
  /** How long it stays, for a wait. */
  readonly seconds?: number;
}

/** One way to open the app, as plain data. */
export interface ListedOpening {
  readonly id: string;
  readonly name: string;
  readonly at: string;
  readonly gives: ReadonlyArray<string>;
  readonly do: ReadonlyArray<ListedAct>;
}

/** One Step a story can be made of, as plain data. */
export interface ListedStep extends Required<Facts> {
  readonly id: string;
  readonly name: string;
  readonly from: string;
  readonly to: string;
  readonly do: ReadonlyArray<ListedAct>;
}

/** One Flow, or a group of them, as plain data: `parent` is the id of the group it is in. */
export interface ListedFlow {
  readonly id: string;
  readonly kind: 'group' | 'flow';
  readonly name: string;
  readonly about: string | null;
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

const BY = {
  Click: 'person',
  Hold: 'person',
  Type: 'person',
  Control: 'outside',
  Wait: 'time',
  WaitFor: 'time',
} as const;

const listedAct = (act: Act): ListedAct => ({
  label: labelOf(act),
  by: BY[act._tag],
  ...(act._tag === 'Wait' ? { seconds: act.seconds } : {}),
});

const idsOf = ({ opening, steps }: Path<any>): ReadonlyArray<string> => [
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
      about: isFlow ? null : one.about,
      depth: parent === null ? 0 : parent.depth + 1,
      parent: parent?.id ?? null,
      story: isFlow ? idsOf(one.path) : [],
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

const openingSignature = ({ at, url, gives, do: acts }: Opening) =>
  JSON.stringify([at.name, url, gives, acts.map(signatureOf)]);

const stepSignature = ({ to, needs, unless, gives, ends, do: acts }: Step) =>
  JSON.stringify([to.name, needs, unless, gives, ends, acts.map(signatureOf)]);

const partsOf = (found: ReadonlyArray<Found>) => {
  const openings = new Map<string, Opening>();
  const steps = new Map<string, Step>();
  for (const { flow } of found) {
    if (flow === null) continue;
    const { opening } = flow.path;
    keep(openings, openingId(opening), opening, openingSignature);
    for (const step of flow.path.steps)
      keep(steps, stepId(step), step, stepSignature);
  }
  return { openings, steps };
};

/** Every Flow and group of a world, and every opening and Step they are made of, each once. */
export const list = ({ flows }: Holding): Listed => {
  const found = walk(flows, null);
  const { openings, steps } = partsOf(found);
  return {
    flows: found.map(({ listed }) => listed),
    openings: [...openings].map(([id, { name, at, gives, do: acts }]) => ({
      id,
      name,
      at: at.name,
      gives,
      do: acts.map(listedAct),
    })),
    steps: [...steps].map(
      ([id, { name, from, to, needs, unless, gives, ends, do: acts }]) => ({
        id,
        name,
        from: from.name,
        to: to.name,
        needs,
        unless,
        gives,
        ends,
        do: acts.map(listedAct),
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
): Path<any> => {
  const { openings, steps } = partsOf(walk(flows, null));
  const opening = first === undefined ? undefined : openings.get(first);
  if (opening === undefined)
    throw new Error(`[@kestack/kabuki] Flow: no opening has the id ${first}`);
  let path: Path<any> = startOf(opening);
  for (const id of rest) {
    const step = steps.get(id);
    if (step === undefined)
      throw new Error(`[@kestack/kabuki] Flow: no Step has the id ${id}`);
    path = path.next(step);
  }
  return path;
};
