import type { Hooks, VNode, VNodeData } from 'snabbdom';
import { vnode } from 'snabbdom/build/vnode.js';
import type { Part } from './part.ts';

/**
 * What a View may draw: one root, text, or nothing.
 *
 * Several roots need an element around them.
 */
export type Drawn = VNode | string | null | undefined;

export interface Spec {
  readonly name: `kabuki-${string}`;
  readonly draw: (part: Part, ...args: ReadonlyArray<any>) => Drawn;
  readonly args: ReadonlyArray<unknown>;
  parent?: Part;
  live?: Part;
}

export interface PartNode extends VNode {
  data: VNodeData & { readonly hook: Hooks; readonly part: Spec };
}

export interface Heard extends VNode {
  listener?: unknown;
}

export const bare = (
  sel: string | undefined,
  data: VNodeData,
  text?: string,
): VNode => vnode(sel, data, undefined, text, undefined);

export const nodeOf = (
  spec: Spec,
  hook: Hooks,
  key: PropertyKey | undefined,
): PartNode =>
  bare(spec.name, { key, hook, part: spec } as VNodeData) as PartNode;

export const isPart = (node: unknown): node is PartNode =>
  (node as Partial<PartNode> | null)?.data?.part !== undefined;

export const rootOf = (drawn: Drawn): VNode => {
  if (drawn === null || drawn === undefined) return bare('!', {}, '');
  if (typeof drawn === 'string') return bare(undefined, {}, drawn);
  if (
    typeof drawn !== 'object' ||
    !('sel' in drawn) ||
    (drawn.sel === undefined && drawn.children !== undefined)
  )
    throw new TypeError(
      '[@kestack/kabuki] a View draws one root element, text or nothing: put several in one element',
    );
  return drawn;
};

const again = ({ data, key }: PartNode): PartNode => {
  const { name, draw, args } = data.part;
  const node = nodeOf({ name, draw, args }, data.hook, key);
  if (data.ns !== undefined) node.data.ns = data.ns;
  return node;
};

export const ownedBy = (node: VNode, part: Part): VNode => {
  if (isPart(node)) {
    const { live, parent } = node.data.part;
    const own = live || parent ? again(node) : node;
    own.data.part.parent = part;
    return own;
  }
  const own =
    node.elm === undefined
      ? node
      : vnode(node.sel, node.data, node.children, node.text, undefined);
  const drawn = own.children;
  drawn?.forEach((child, at) => {
    if (!child || typeof child !== 'object') return;
    const mine = ownedBy(child, part);
    if (mine === child) return;
    if (own.children === drawn) own.children = [...drawn];
    own.children![at] = mine;
  });
  return own;
};
