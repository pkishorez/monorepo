import { isWithin } from '../../../../../../server/rpc/contract/index.js';
import { ancestorsOf, nameOf } from './paths.js';

export type NodeKind = 'folder' | 'file' | 'package';

export interface TreeNode {
  readonly path: string;
  readonly name: string;
  readonly kind: NodeKind;
  readonly label?: string;
  readonly children: ReadonlyArray<TreeNode>;
}

export interface Leaf {
  readonly path: string;
  readonly kind: 'file' | 'package';
}

export interface FolderTree {
  readonly root: TreeNode;
  readonly nodes: ReadonlyMap<string, TreeNode>;
}

interface Draft {
  readonly path: string;
  readonly name: string;
  readonly kind: NodeKind;
  readonly children: Map<string, Draft>;
}

const byKind = (left: Draft, right: Draft) => {
  const rank = (draft: Draft) => (draft.kind === 'file' ? 1 : 0);
  return rank(left) - rank(right) || left.name.localeCompare(right.name);
};

const draftOf = (path: string, kind: NodeKind): Draft => ({
  path,
  name: nameOf(path),
  kind,
  children: new Map(),
});

export function buildTree(
  base: string,
  leaves: Iterable<Leaf>,
  labels: ReadonlyMap<string, string> = new Map(),
): FolderTree {
  const top = draftOf(base, 'folder');
  for (const { path, kind } of leaves) {
    if (path === base || !isWithin(path, base)) continue;
    const segments = path.slice(base === '' ? 0 : base.length + 1).split('/');
    let at: Draft | null = top;
    for (const segment of segments.slice(0, -1)) {
      const next: Draft =
        at.children.get(segment) ??
        draftOf(at.path === '' ? segment : `${at.path}/${segment}`, 'folder');
      at.children.set(segment, next);
      at = next.kind === 'folder' ? next : null;
      if (at === null) break;
    }
    if (at === null) continue;
    const name = segments.at(-1)!;
    if (kind === 'package' || at.children.get(name) === undefined)
      at.children.set(name, draftOf(path, kind));
  }
  const nodes = new Map<string, TreeNode>();
  const freeze = ({ path, name, kind, children }: Draft): TreeNode => {
    const label = labels.get(path);
    const node: TreeNode = {
      path,
      name,
      kind,
      ...(label === undefined ? {} : { label }),
      children: [...children.values()].sort(byKind).map(freeze),
    };
    nodes.set(path, node);
    return node;
  };
  return { root: freeze(top), nodes };
}

export interface Row {
  readonly node: TreeNode;
  readonly depth: number;
}

export function visibleRows(
  from: TreeNode,
  isOpen: (path: string) => boolean,
): ReadonlyArray<Row> {
  const rows: Array<Row> = [];
  const walk = (node: TreeNode, depth: number) => {
    for (const child of node.children) {
      rows.push({ node: child, depth });
      if (child.kind === 'folder' && isOpen(child.path)) walk(child, depth + 1);
    }
  };
  walk(from, 0);
  return rows;
}

export function visibleOf(
  tree: FolderTree,
  from: string,
  isOpen: (path: string) => boolean,
  path: string,
): string | undefined {
  if (path === from || !isWithin(path, from)) return undefined;
  const chain = [path, ...ancestorsOf(path)]
    .filter((folder) => folder !== from && isWithin(folder, from))
    .reverse();
  let nearest: string | undefined;
  for (const at of chain) {
    const node = tree.nodes.get(at);
    if (node === undefined) return nearest;
    if (node.kind !== 'folder' || !isOpen(at)) return at;
    nearest = at;
  }
  return nearest;
}

export function foldersInside(node: TreeNode): ReadonlyArray<string> {
  return node.children.flatMap((child) =>
    child.kind === 'folder' ? [child.path, ...foldersInside(child)] : [],
  );
}

const RESULTS = 100;

export function searchTree(
  { root, nodes }: FolderTree,
  query: string,
): ReadonlyArray<TreeNode> {
  const wanted = query.trim().toLowerCase();
  if (wanted === '') return [];
  const score = ({ path, name, label }: TreeNode) => {
    const own = name.toLowerCase();
    if (own.startsWith(wanted)) return 0;
    if (own.includes(wanted)) return 1;
    if (label?.toLowerCase().includes(wanted)) return 2;
    return path.toLowerCase().includes(wanted) ? 3 : null;
  };
  return [...nodes.values()]
    .flatMap((node) => {
      const tier = node === root ? null : score(node);
      return tier === null ? [] : [{ node, tier }];
    })
    .sort(
      (one, other) =>
        one.tier - other.tier ||
        one.node.path.length - other.node.path.length ||
        one.node.path.localeCompare(other.node.path),
    )
    .slice(0, RESULTS)
    .map(({ node }) => node);
}
