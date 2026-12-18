import { isDeepStrictEqual } from 'node:util';
import { changesBetween, lineOf } from './changes.js';
import { fits } from './fits.js';
import { nextRelease } from './next.js';
import { dependenciesOf, dependsOnIn, isStable } from './parts.js';
import type { Layer, Release, Releases } from './release.js';

export interface Checked {
  readonly problems: ReadonlyArray<string>;
  readonly breaks: ReadonlyArray<string>;
}

const FIELDS = ['version', 'dependsOn', 'changes', 'contract'] as const;

const shown = (value: unknown) => JSON.stringify(value) ?? 'nothing';

const editedIn = (live: Layer, here: Layer) =>
  live.releases
    .filter((entry, at) => !isDeepStrictEqual(entry, here.releases[at]))
    .map(
      ({ version }) =>
        `${version} is live, and its entry was changed or removed`,
    );

const wrongIn = (name: string, entry: Release, expected: Release) =>
  FIELDS.filter(
    (field) => !isDeepStrictEqual(entry[field], expected[field]),
  ).map((field) =>
    field === 'contract'
      ? `its contract changed after ${entry.version} was written: run pnpm -F @kestack/connect-v2-release release ${name} --why "The reason"`
      : `${entry.version} says "${field}" is ${shown(entry[field])}, and it should be ${shown(expected[field])}`,
  );

const unfitIn = (name: string, here: Releases) => {
  const entry = here[name]?.releases.at(-1);
  if (entry === undefined) return [];
  return dependenciesOf(name).flatMap((other) => {
    const version = here[other]?.releases.at(-1)?.version;
    if (version === undefined)
      return [`${other} has no release for it to depend on`];
    const needed = entry.dependsOn[other];
    return needed !== undefined && fits(needed, version)
      ? []
      : [
          `${entry.version} depends on ${other} ${needed ?? 'nothing'}, and ${other} is now ${version}: release ${name} too`,
        ];
  });
};

const unstableIn = (name: string, live: Layer | undefined, here: Layer) =>
  isStable(name) && live !== undefined
    ? Object.entries(live.contracts).flatMap(([contract, calls]) =>
        Object.entries(calls)
          .filter(
            ([call, shape]) =>
              !isDeepStrictEqual(shape, here.contracts[contract]?.[call]),
          )
          .map(
            ([call]) =>
              `${contract}.${call} changed, and installed Launchers rely on it: put it back, and add a new call instead`,
          ),
      )
    : [];

const checkLayer = (
  name: string,
  live: Layer | undefined,
  here: Releases,
): Checked => {
  const layer = here[name];
  if (layer === undefined)
    return {
      problems: ['it is live, and its releases file is gone'],
      breaks: [],
    };
  const refused = [
    ...(live === undefined ? [] : editedIn(live, layer)),
    ...unstableIn(name, live, layer),
  ];
  if (refused.length > 0) return { problems: refused, breaks: [] };
  const [entry, ...more] = layer.releases.slice(live?.releases.length ?? 0);
  if (more.length > 0)
    return { problems: ['it adds more than one entry at once'], breaks: [] };
  if (entry === undefined) {
    const changed = changesBetween(live?.contracts ?? {}, layer.contracts);
    return {
      problems: [
        ...changed.map(
          (change) => `its contract changed with no entry: ${lineOf(change)}`,
        ),
        ...unfitIn(name, here),
      ],
      breaks: [],
    };
  }
  const expected = nextRelease({
    live,
    contracts: layer.contracts,
    dependsOn: dependsOnIn(name, here),
    why: entry.why,
    date: entry.date,
  });
  const wrong = wrongIn(name, entry, expected);
  return {
    problems: wrong.length > 0 ? wrong : unfitIn(name, here),
    breaks: expected.changes
      .filter(({ impact }) => impact === 'major')
      .map(lineOf),
  };
};

export const checkReleases = (live: Releases, here: Releases): Checked => {
  const names = [...new Set([...Object.keys(live), ...Object.keys(here)])];
  const checked = names.toSorted().map((name) => {
    const { problems, breaks } = checkLayer(name, live[name], here);
    const named = (line: string) => `${name}: ${line}`;
    return { problems: problems.map(named), breaks: breaks.map(named) };
  });
  return {
    problems: checked.flatMap(({ problems }) => problems),
    breaks: checked.flatMap(({ breaks }) => breaks),
  };
};
