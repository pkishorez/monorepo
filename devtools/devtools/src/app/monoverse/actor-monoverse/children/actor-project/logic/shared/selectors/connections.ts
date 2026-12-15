import { isWithin } from '../../../../../../server/rpc/contract/index.js';
import type { Link } from '../../../../../../services/projects/contract/index.js';
import type { Towards } from '../shape/index.js';
import type { NodeKind } from './folder-tree.js';
import { nameOf } from './paths.js';
import type { Graph } from './graph.js';

const keyOf = ([from, to]: Link) => `${from}\0${to}`;

function* crossings(links: ReadonlyArray<Link>, centre: string) {
  for (const link of links) {
    const [from, to] = link;
    const fromInside = isWithin(from, centre);
    if (fromInside === isWithin(to, centre)) continue;
    const towards: Towards = fromInside ? 'uses' : 'usedBy';
    yield { link, towards, far: fromInside ? to : from };
  }
}

const brokenIn = ({ broken }: Graph): ReadonlySet<string> =>
  new Set(
    broken.flatMap(({ from, to }) =>
      to === undefined ? [] : [keyOf([from, to])],
    ),
  );

export interface Tie {
  readonly towards: ReadonlyArray<Towards>;
  readonly broken: boolean;
}

export function tiesOf(
  graph: Graph,
  centre: string,
  rowOf: (path: string) => string | undefined,
): ReadonlyMap<string, Tie> {
  const ties = new Map<string, Tie>();
  const broken = brokenIn(graph);
  for (const { link, towards, far } of crossings(graph.links, centre)) {
    const row = rowOf(far);
    if (row === undefined || isWithin(centre, row)) continue;
    const before = ties.get(row) ?? { towards: [], broken: false };
    ties.set(row, {
      towards: before.towards.includes(towards)
        ? before.towards
        : [...before.towards, towards],
      broken: before.broken || broken.has(keyOf(link)),
    });
  }
  return ties;
}

export interface Neighbour {
  readonly path: string;
  readonly name: string;
  readonly kind: NodeKind;
  readonly count: number;
  readonly broken: boolean;
}

export interface Picture {
  readonly uses: ReadonlyArray<Neighbour>;
  readonly usedBy: ReadonlyArray<Neighbour>;
}

const besideCentre = (centre: string, far: string) => {
  const own = centre.split('/');
  const segments = far.split('/');
  let shared = 0;
  while (shared < own.length && own[shared] === segments[shared]) shared += 1;
  return segments.slice(0, shared + 1).join('/');
};

const kindIn = ({ files, packages }: Graph, path: string): NodeKind => {
  if (packages.some((one) => one.path === path)) return 'package';
  return files.includes(path) ? 'file' : 'folder';
};

export const nodeIn = (
  graph: Graph,
  path: string,
): Pick<Neighbour, 'path' | 'name' | 'kind'> => ({
  path,
  name: graph.packages.find((one) => one.path === path)?.name ?? nameOf(path),
  kind: kindIn(graph, path),
});

export function pictureOf(graph: Graph, centre: string): Picture {
  const alone = kindIn(graph, centre) !== 'folder';
  const broken = brokenIn(graph);
  const found = {
    uses: new Map<string, { far: Set<string>; broken: boolean }>(),
    usedBy: new Map<string, { far: Set<string>; broken: boolean }>(),
  };
  for (const { link, towards, far } of crossings(graph.links, centre)) {
    const path = alone ? far : besideCentre(centre, far);
    const group = found[towards].get(path) ?? {
      far: new Set(),
      broken: false,
    };
    group.far.add(far);
    group.broken ||= broken.has(keyOf(link));
    found[towards].set(path, group);
  }
  const listed = (towards: Towards) =>
    [...found[towards]]
      .map(([path, { far, ...rest }]): Neighbour => ({
        ...rest,
        ...nodeIn(graph, path),
        count: far.size,
      }))
      .sort(
        (one, other) =>
          Number(other.broken) - Number(one.broken) ||
          other.count - one.count ||
          one.path.localeCompare(other.path),
      );
  return { uses: listed('uses'), usedBy: listed('usedBy') };
}
