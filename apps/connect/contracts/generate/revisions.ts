import { diffContract } from '@kestack/rpc-toolkit/snapshot';
import type { Contract, Contracts, Revision, Revisions } from './schema.ts';

type Calls = Contract['calls'];

const SHARED = 'About';

const namesIn = (calls: Calls) =>
  Object.keys(calls).filter((name) => name !== SHARED);

const without = (names: readonly string[], others: Calls) =>
  names.filter((name) => !Object.hasOwn(others, name));

const differences = (name: string, before: Calls, after: Calls) =>
  diffContract({ [name]: before[name]! }, { [name]: after[name]! });

const listed = (changes: Revision['changes']): Revision['changes'] =>
  Object.fromEntries(
    Object.entries(changes).filter(([, names]) => names.length > 0),
  );

const callProblems = ({ calls, deprecated }: Contract): readonly string[] => [
  ...namesIn(deprecated)
    .filter((name) => Object.hasOwn(calls, name))
    .map((name) => `${name} is in both contract.ts and deprecated.ts`),
  ...namesIn(calls)
    .filter((name) => calls[name]!.error === null)
    .map((name) => `${name} cannot say no. Give it the error Refused`),
];

const neverShipped = (
  live: Contract | undefined,
  { deprecated }: Contract,
): readonly string[] =>
  namesIn(deprecated)
    .filter(
      (name) =>
        !Object.hasOwn(live?.calls ?? {}, name) &&
        !Object.hasOwn(live?.deprecated ?? {}, name),
    )
    .map(
      (name) => `${name} was never in production. Delete it from deprecated.ts`,
    );

const currentCallProblems = (
  live: Contract,
  here: Contract,
): readonly string[] =>
  namesIn(live.calls).flatMap((name) => {
    if (Object.hasOwn(here.calls, name))
      return differences(name, live.calls, here.calls)
        .filter(({ impact }) => impact === 'breaking')
        .map(
          ({ path, reason }) =>
            `${[name, ...path].join('.')}: ${reason}. Add a new call instead, and move ${name} to deprecated.ts`,
        );
    if (!Object.hasOwn(here.deprecated, name))
      return [`${name} must be answered for ever. Move it to deprecated.ts`];
    return differences(name, live.calls, here.deprecated).length === 0
      ? []
      : [`${name} must move to deprecated.ts exactly as it was`];
  });

const deprecatedCallProblems = (
  live: Contract,
  here: Contract,
): readonly string[] =>
  namesIn(live.deprecated).flatMap((name) => {
    if (Object.hasOwn(here.calls, name))
      return [`${name} is deprecated and cannot come back. Add a new call`];
    if (!Object.hasOwn(here.deprecated, name))
      return [`${name} must be answered for ever. Put it back`];
    return differences(name, live.deprecated, here.deprecated).length === 0
      ? []
      : [`${name} is deprecated and must stay exactly as it was`];
  });

const problemsSince = (live: Contract, here: Contract): readonly string[] => [
  ...(live.address === here.address
    ? []
    : [
        `The address cannot change from ${live.address} to ${here.address}, because older callers would not find it`,
      ]),
  ...currentCallProblems(live, here),
  ...deprecatedCallProblems(live, here),
];

const changesFrom = (
  live: Contract | undefined,
  here: Contract,
): Revision['changes'] => {
  if (live === undefined) return listed({ added: namesIn(here.calls) });
  return listed({
    added: without(namesIn(here.calls), live.calls),
    changed: namesIn(here.calls).filter(
      (name) =>
        Object.hasOwn(live.calls, name) &&
        differences(name, live.calls, here.calls).length > 0,
    ),
    deprecated: without(namesIn(here.deprecated), live.deprecated),
  });
};

const nextRevisions = (
  live: Contract | undefined,
  here: Contract,
): Revisions => {
  const shipped = live?.revisions ?? [];
  const changes = changesFrom(live, here);
  if (live !== undefined && Object.keys(changes).length === 0) return shipped;
  return [
    {
      revision: (shipped[0]?.revision ?? 0) + 1,
      calls: namesIn(here.calls),
      deprecated: namesIn(here.deprecated),
      changes,
    },
    ...shipped,
  ];
};

const refuseLostProduction = (here: Contracts) => {
  const isPastFirst = Object.values(here).some(({ revisions }) =>
    revisions.some(({ revision }) => revision > 1),
  );
  if (isPastFirst)
    throw new Error(
      'The production Git tag was not found, so there is nothing to count the revisions from',
    );
};

export const nextContracts = ({
  production,
  here,
}: {
  readonly production: Contracts | null;
  readonly here: Contracts;
}): Contracts => {
  if (production === null) refuseLostProduction(here);
  const live = production ?? {};
  const problems = [
    ...Object.keys(live)
      .filter((name) => !Object.hasOwn(here, name))
      .map((name) => `${name}: it is in production, and gone from src/`),
    ...Object.entries(here).flatMap(([name, contract]) => {
      const before = live[name];
      return [
        ...callProblems(contract),
        ...(before === undefined ? [] : problemsSince(before, contract)),
        ...neverShipped(before, contract),
      ].map((problem) => `${name}: ${problem}`);
    }),
  ];
  if (problems.length > 0) throw new Error(problems.join('\n'));
  return Object.fromEntries(
    Object.entries(here).map(([name, contract]) => [
      name,
      { ...contract, revisions: nextRevisions(live[name], contract) },
    ]),
  );
};
