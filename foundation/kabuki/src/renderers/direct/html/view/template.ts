import { Children, Region } from './html.ts';
import type { Content, Setting, Tag } from './html.ts';

type TextValue = {
  kind: 'text';
  name: string;
  value: (self: unknown) => unknown;
};
export type Binding = Setting | TextValue | Children | Region;
export interface TextBinding {
  readonly path: readonly number[];
  readonly read: TextValue['value'];
}
export interface Template {
  readonly inline?: { readonly text?: TextBinding };
  readonly partIndices: readonly number[];
  readonly root: Node;
  readonly bindings: readonly { path: readonly number[]; binding: Binding }[];
}

export const field = (name: string) =>
  name === 'value' || name === 'checked' || name === 'selected';
export const write = (
  node: Node,
  kind: 'attr' | 'prop' | 'style' | 'text',
  name: string,
  value: unknown,
) => {
  switch (kind) {
    case 'text':
      (node as Text).data =
        value == null || value === false ? '' : String(value);
      break;
    case 'attr':
      if (typeof value === 'boolean' && name.startsWith('aria-'))
        (node as Element).setAttribute(name, String(value));
      else if (value == null || value === false)
        (node as Element).removeAttribute(name);
      else
        (node as Element).setAttribute(
          name,
          value === true ? '' : String(value),
        );
      break;
    case 'style':
      (node as HTMLElement).style.setProperty(name, String(value ?? ''));
      break;
    case 'prop':
      Reflect.set(node, name, value);
      break;
  }
};

const SVG = 'http://www.w3.org/2000/svg';
export const inSvg = (parent: Element | null, fallback = false) =>
  parent
    ? parent.namespaceURI === SVG && parent.localName !== 'foreignObject'
    : fallback;
export const prepare = (content: Content, svgRoot = false): Template => {
  const bindings: Array<{ path: number[]; binding: Binding }> = [];
  const fields: typeof bindings = [];
  const top = document.createDocumentFragment();
  const append = (
    parent: Node,
    part: Content,
    above: number[],
    svg: boolean,
  ): void => {
    if (Array.isArray(part)) {
      for (const item of part) append(parent, item, above, svg);
      return;
    }
    const path = [...above, parent.childNodes.length];
    if (part instanceof Children || part instanceof Region) {
      parent.appendChild(document.createComment(''));
      bindings.push({ path, binding: part });
    } else if (typeof part === 'function') {
      parent.appendChild(document.createTextNode(''));
      bindings.push({ path, binding: { kind: 'text', name: '', value: part } });
    } else if (part && typeof part === 'object') {
      const { tag, settings, contents } = part as Tag;
      const inSvg = svg || tag === 'svg';
      const el = inSvg
        ? document.createElementNS(SVG, tag)
        : document.createElement(tag);
      parent.appendChild(el);
      for (const binding of settings) {
        if (binding.kind === 'prop' && field(binding.name))
          fields.push({ path, binding });
        else if (
          (binding.kind === 'attr' || binding.kind === 'style') &&
          typeof binding.value !== 'function'
        )
          write(el, binding.kind, binding.name, binding.value);
        else bindings.push({ path, binding });
      }
      for (const item of contents)
        append(el, item, path, inSvg && tag !== 'foreignObject');
    } else if (part != null && part !== false)
      parent.appendChild(document.createTextNode(String(part)));
  };
  append(top, content, [], svgRoot);
  bindings.push(...fields);
  const partIndices: number[] = [];
  bindings.forEach(({ binding }, index) => {
    if (
      binding instanceof Children ||
      binding instanceof Region ||
      binding.kind === 'attach' ||
      binding.kind === 'event'
    )
      partIndices.push(index);
  });
  if (
    top.childNodes.length === 1 &&
    top.firstChild?.nodeType !== Node.COMMENT_NODE
  ) {
    for (const entry of bindings) entry.path = entry.path.slice(1);
    const root = top.firstChild!;
    if (!bindings.length) return { root, partIndices, bindings, inline: {} };
    const only = bindings.length === 1 ? bindings[0] : undefined;
    if (only && 'kind' in only.binding && only.binding.kind === 'text') {
      const read = only.binding.value;
      return {
        root,
        partIndices,
        bindings,
        inline: { text: { path: only.path, read } },
      };
    }
    return { root, partIndices, bindings };
  }
  return { root: top, partIndices, bindings };
};

const htmlBranches = new WeakMap<object, Template>();
const svgBranches = new WeakMap<object, Template>();

export const branch = (content: Content, svg: boolean): Template => {
  if (!content || typeof content !== 'object') return prepare(content, svg);
  const cache = svg ? svgBranches : htmlBranches;
  let template = cache.get(content);
  if (!template) cache.set(content, (template = prepare(content, svg)));
  return template;
};
