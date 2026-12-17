import { isDeepStrictEqual } from 'node:util';
import { changesBetween } from './changes.js';
import { fits } from './fits.js';
import { layerAbove } from './layers.js';
import { nextRelease } from './next.js';
import type { Layer, Release, Releases } from './release.js';

export interface Checked {
  readonly problems: ReadonlyArray<string>;
  readonly breaks: ReadonlyArray<string>;
}

const FIELDS = ['version', 'dependsOn', 'breaks', 'contract'] as const;

const shown = (value: unknown) => JSON.stringify(value) ?? 'nothing';

const editedIn = (live: Layer, here: Layer) =>
  live.releases
    .filter((entry, at) => !isDeepStrictEqual(entry, here.releases[at]))
    .map(
      ({ version }) =>
        `${version} is live, and its entry was changed or removed`,
    );

const wrongIn = (entry: Release, expected: Release) =>
  FIELDS.filter(
    (field) => !isDeepStrictEqual(entry[field], expected[field]),
  ).map(
    (field) =>
      `${entry.version} says "${field}" is ${shown(entry[field])}, and it should be ${shown(expected[field])}`,
  );

const aboveOf = (name: string, here: Releases) => {
  const above = layerAbove(name);
  const version =
    above === undefined ? undefined : here[above]?.releases.at(-1)?.version;
  return above === undefined || version === undefined
    ? undefined
    : { name: above, version };
};

const unfitIn = (name: string, here: Releases) => {
  const above = layerAbove(name);
  const entry = here[name]?.releases.at(-1);
  if (above === undefined || entry === undefined) return [];
  const version = here[above]?.releases.at(-1)?.version;
  if (version === undefined)
    return [`${above} has no release for it to depend on`];
  const dependsOn = entry.dependsOn?.[above];
  return dependsOn !== undefined && fits(dependsOn, version)
    ? []
    : [
        `${entry.version} depends on ${above} ${dependsOn ?? 'nothing'}, and ${above} is now ${version}: release ${name} too`,
      ];
};

const checkLayer = (
  name: string,
  live: Layer | undefined,
  here: Releases,
): Checked => {
  const layer = here[name];
  if (layer === undefined)
    return {
      problems: ['it is live, and its release.json is gone'],
      breaks: [],
    };
  const edited = live === undefined ? [] : editedIn(live, layer);
  if (edited.length > 0) return { problems: edited, breaks: [] };
  const [entry, ...more] = layer.releases.slice(live?.releases.length ?? 0);
  if (more.length > 0)
    return { problems: ['it adds more than one entry at once'], breaks: [] };
  if (entry === undefined) {
    const { breaks, quiet } = changesBetween(
      live?.contracts ?? {},
      layer.contracts,
    );
    const changed = [...breaks, ...quiet];
    return {
      problems: [
        ...changed.map((line) => `its contract changed with no entry: ${line}`),
        ...unfitIn(name, here),
      ],
      breaks: [],
    };
  }
  const expected = nextRelease({
    live,
    contracts: layer.contracts,
    above: aboveOf(name, here),
    why: entry.why,
    date: entry.date,
  });
  const wrong = wrongIn(entry, expected);
  return {
    problems: wrong.length > 0 ? wrong : unfitIn(name, here),
    breaks: expected.breaks,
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
