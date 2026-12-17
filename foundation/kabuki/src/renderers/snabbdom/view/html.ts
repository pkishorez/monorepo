import type { VNode } from 'snabbdom';
import {
  attributesOf,
  contentOf,
  enter,
  rootPart,
  selectorOf,
} from './shared/index.ts';
import type { Stage } from './shared/index.ts';

const VOID = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'source',
  'track',
  'wbr',
]);

const RAW = new Set(['script', 'style']);

const DROPS_A_NEWLINE = new Set(['pre', 'textarea', 'listing']);

const ENTITIES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
};

const escaped = (text: string) =>
  text.replace(/[&<>"]/g, (character) => ENTITIES[character]!);

const rawText = (tag: string, text: string) =>
  text
    .replace(new RegExp(`</(${tag})`, 'gi'), '<\\/$1')
    .replace(/<!--(?=[^]*<script)/gi, '\\u003c!--');

const commentText = (text: string) =>
  text.replace(/--/g, '- -').replace(/^-?>/, ' $&').replace(/-$/, '- ');

const named = (kind: string, name: string, allowed: RegExp): string => {
  if (!allowed.test(name))
    throw new Error(
      `[@kestack/kabuki] ${JSON.stringify(name)} is no name for ${kind}`,
    );
  return name;
};

const tagged = (tag: string) =>
  named('an element', tag, /^[a-z][^\s"'<>/=]*$/i);

const textOf = (node: VNode): string =>
  node.children?.length
    ? node.children
        .map((child) => (typeof child === 'object' ? textOf(child) : ''))
        .join('')
    : (node.text ?? '');

interface Choice {
  left: string | undefined;
}

const insideOf = (node: VNode, tag: string, choice?: Choice): string => {
  const { props } = node.data!;
  const content = contentOf(node);
  if (content === 'innerHTML') return String(props!.innerHTML);
  if (content !== undefined) return escaped(String(props![content] ?? ''));
  if (RAW.has(tag)) return rawText(tag, textOf(node));
  if (!node.children?.length) return escaped(String(node.text ?? ''));
  const chosen: Choice | undefined =
    tag === 'select' && props?.value !== undefined
      ? { left: String(props.value) }
      : choice;
  return node.children
    .map((child) =>
      child && typeof child === 'object' ? printed(child, chosen) : '',
    )
    .join('');
};

const optionValue = (node: VNode, attributes: ReadonlyMap<string, string>) =>
  attributes.get('value') ?? textOf(node).trim().replace(/\s+/g, ' ');

const printed = (node: VNode, choice?: Choice): string => {
  node.data?.hook?.init?.(node);
  const { sel } = node;
  if (sel === '!') return `<!--${commentText(node.text ?? '')}-->`;
  if (!sel) return escaped(String(node.text ?? ''));
  node.data ??= {};
  const tag = tagged(selectorOf(sel).tag);
  const attributes = new Map(attributesOf(node));
  if (tag === 'option' && choice) {
    attributes.delete('selected');
    if (optionValue(node, attributes) === choice.left) {
      choice.left = undefined;
      attributes.set('selected', '');
    }
  }
  const open = `<${tag}${[...attributes]
    .map(
      ([name, value]) =>
        ` ${named('an attribute', name, /^[^\s"'<>/=\0]+$/)}="${escaped(value)}"`,
    )
    .join('')}>`;
  if (VOID.has(tag)) return open;
  const inside = insideOf(node, tag, choice);
  const newline =
    DROPS_A_NEWLINE.has(tag) && inside.startsWith('\n') ? '\n' : '';
  return `${open}${newline}${inside}</${tag}>`;
};

const nothing = () => {};

const server: Stage = {
  onPage: false,
  settled: false,
  mark: nothing,
  awaitSettled: nothing,
  later: nothing,
  entered: nothing,
  patch: nothing,
  failed: (_part, error) => {
    throw error;
  },
};

/**
 * A tree as HTML, as a server sends it: what `hydrate` takes over in the
 * browser.
 *
 * It starts no work. A lazy View is drawn only once its code has loaded, and a
 * View that throws makes it throw.
 */
export const html = (node: VNode): string => {
  const root = rootPart(node);
  enter(root, server);
  return printed(root);
};
