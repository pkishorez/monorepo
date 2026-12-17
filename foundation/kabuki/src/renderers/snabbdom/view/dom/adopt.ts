import type { Module, VNode } from 'snabbdom';
import {
  attributesOf,
  bare,
  contentOf,
  enter,
  isPart,
  selectorOf,
} from '../shared/index.ts';

export interface Adopter {
  readonly modules: ReadonlyArray<Module>;
  readonly patch: (was: VNode, now: VNode) => void;
}

const childrenOf = (node: VNode): Array<VNode> => {
  if (node.children?.length)
    return node.children.filter(
      (child): child is VNode => child !== null && typeof child === 'object',
    );
  return node.text === undefined ? [] : [bare(undefined, {}, node.text)];
};

const TEXT = '#text';

const shapeOf = (names: ReadonlyArray<string>) =>
  names.filter((name, at) => name !== TEXT || names[at - 1] !== TEXT).join();

const wantedShape = (nodes: ReadonlyArray<VNode>) =>
  shapeOf(
    nodes.flatMap(({ sel, text }) => {
      if (sel === '!') return ['#comment'];
      if (sel) return [selectorOf(sel).tag.toLowerCase()];
      return text === '' ? [] : [TEXT];
    }),
  );

const foundShape = (nodes: Iterable<Node>) =>
  shapeOf([...nodes].map(({ nodeName }) => nodeName.toLowerCase()));

const keepsSelected = (element: Element, name: string) =>
  name === 'selected' && element.localName === 'option';

const writeAttributes = (node: VNode, element: Element) => {
  const wanted = attributesOf(node);
  for (const { name } of Array.from(element.attributes))
    if (!wanted.has(name) && !keepsSelected(element, name))
      element.removeAttribute(name);
  for (const [name, value] of wanted)
    if (element.getAttribute(name) !== value) element.setAttribute(name, value);
};

const heldBy = (node: VNode, element: Element): VNode => {
  const { attrs, dataset, class: toggled, props } = node.data!;
  const now = element as unknown as Readonly<Record<string, unknown>>;
  return bare(node.sel, {
    ...(attrs && { attrs }),
    ...(dataset && { dataset }),
    ...(toggled && { class: toggled }),
    ...(props && {
      props: Object.fromEntries(
        Object.keys(props).map((name) => [name, now[name]]),
      ),
    }),
  });
};

const adoptText = (text: string, at: Node | null, parent: Node): Node => {
  if (at?.nodeType !== Node.TEXT_NODE)
    return parent.insertBefore(document.createTextNode(text), at);
  const found = at as Text;
  if (found.data !== text) {
    if (found.data.startsWith(text)) found.splitText(text.length);
    else found.data = text;
  }
  return found;
};

export const adopt = (
  root: VNode,
  host: Element,
  { modules, patch }: Adopter,
): void => {
  const inserted: Array<VNode> = [];
  let warned = false;

  const redrawn = (node: VNode, element: Element) => {
    if (!warned)
      console.warn(
        `[@kestack/kabuki] the page the server drew differs inside <${element.localName}>, which is drawn again`,
      );
    warned = true;
    element.textContent = '';
    const { data, key, sel } = node;
    patch({ ...bare(sel, data!), key, children: [], elm: element }, node);
  };

  const inside = (node: VNode, element: Element) => {
    if (contentOf(node) !== undefined) return;
    const children = childrenOf(node);
    for (const child of children) {
      if (isPart(child)) enter(child);
      else child.data?.hook?.init?.(child);
    }
    if (wantedShape(children) !== foundShape(element.childNodes))
      return redrawn(node, element);
    let at: Node | null = element.firstChild;
    for (const child of children) {
      if (!child.sel) at = adoptText(String(child.text ?? ''), at, element);
      adoptNode(child, at!);
      at = at!.nextSibling;
    }
  };

  const adoptNode = (node: VNode, found: Node) => {
    node.elm = found;
    node.data ??= {};
    if (!node.sel || node.sel === '!') {
      const text = node.text ?? '';
      if (found.nodeValue !== text) found.nodeValue = text;
      return;
    }
    const element = found as Element;
    writeAttributes(node, element);
    const held = heldBy(node, element);
    for (const { create } of modules) create?.(held, node);
    inside(node, element);
    const { hook } = node.data;
    hook?.create?.(held, node);
    if (hook?.insert) inserted.push(node);
  };

  for (const { pre } of modules) pre?.();
  inside(root, host);
  for (const node of inserted) node.data!.hook!.insert!(node);
  for (const { post } of modules) post?.();
};
