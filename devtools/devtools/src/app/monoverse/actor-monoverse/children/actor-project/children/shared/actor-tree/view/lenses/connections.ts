import { useMemo } from 'react';

import type { Link } from '../../../../../../../../services/projects/contract/index.js';
import { visibleOf, type FolderTree } from '../../logic/shared/index.js';
import {
  connectionsOf,
  edgesOf,
  findingsOf,
  findingsWithin,
  linkKey,
  type BrokenLink,
  type Connection,
  type Edges,
  type ExceptedLink,
  type Findings,
  type LinkKinds,
  type SelectionFindings,
  type Warned,
  type TreePackage,
} from '../../logic/shared/index.js';

export function useLinkKinds(
  broken: ReadonlyArray<BrokenLink>,
  excepted: ReadonlyArray<ExceptedLink>,
  dev: ReadonlyArray<Link>,
): LinkKinds {
  return useMemo(
    () => ({
      broken: new Set(
        broken.flatMap(({ from, to }) =>
          to === undefined ? [] : [linkKey([from, to])],
        ),
      ),
      excepted: new Set(excepted.map(({ from, to }) => linkKey([from, to]))),
      byException: new Set(
        excepted.flatMap(({ from, to, by }) =>
          by === 'exception' ? [linkKey([from, to])] : [],
        ),
      ),
      dev: new Set(dev.map(linkKey)),
    }),
    [broken, excepted, dev],
  );
}

export function useConnections(
  tree: FolderTree,
  isOpen: (path: string) => boolean,
  selected: string | null,
  links: ReadonlyArray<Link>,
  kinds: LinkKinds,
): ReadonlyMap<string, Connection> {
  return useMemo(() => {
    if (selected === null || !tree.nodes.has(selected)) return new Map();
    return connectionsOf(
      selected,
      links,
      (path) => visibleOf(tree, isOpen, path),
      kinds,
    );
  }, [tree, isOpen, selected, links, kinds]);
}

export function useFindings(
  broken: ReadonlyArray<BrokenLink>,
  packages: ReadonlyArray<TreePackage>,
): Findings {
  return useMemo(() => findingsOf(broken, packages), [broken, packages]);
}

const nothing: SelectionFindings = {
  violations: [],
  warnings: [],
  excepted: [],
};

export function useSelectionFindings(
  selected: string | null,
  base: string,
  broken: ReadonlyArray<BrokenLink>,
  warned: ReadonlyArray<Warned>,
  excepted: ReadonlyArray<ExceptedLink>,
  packages: ReadonlyArray<TreePackage>,
): SelectionFindings {
  return useMemo(
    () =>
      selected === null
        ? nothing
        : findingsWithin(selected, base, broken, warned, excepted, packages),
    [selected, base, broken, warned, excepted, packages],
  );
}

export interface NamedEdge {
  readonly path: string;
  readonly name: string;
  readonly dev: boolean;
}

export interface NamedEdges {
  readonly uses: ReadonlyArray<NamedEdge>;
  readonly usedBy: ReadonlyArray<NamedEdge>;
}

export function usePackageEdges(
  selected: string | null,
  links: ReadonlyArray<Link>,
  kinds: LinkKinds,
  packages: ReadonlyArray<TreePackage>,
): NamedEdges | null {
  return useMemo(() => {
    if (selected === null || packages.length === 0) return null;
    const nameOf = new Map(packages.map(({ path, name }) => [path, name]));
    const named = (side: Edges['uses']) =>
      side
        .map(({ path, dev }) => ({ path, dev, name: nameOf.get(path) ?? path }))
        .sort((left, right) => left.name.localeCompare(right.name));
    const { uses, usedBy } = edgesOf(selected, links, kinds);
    return { uses: named(uses), usedBy: named(usedBy) };
  }, [selected, links, kinds, packages]);
}
