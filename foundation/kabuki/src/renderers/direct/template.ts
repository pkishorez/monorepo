export type Read<S> = (self: S, event: any) => unknown;

export class ChildrenHole<S> {
  readonly of: (self: S) => unknown;
  readonly view: Templated;
  constructor(of: (self: S) => unknown, view: Templated) {
    this.of = of;
    this.view = view;
  }
}

export type Hole<S> = Read<S> | ChildrenHole<S>;

export interface Templated {
  readonly templateFor: (state: string) => Template;
}

type Draws = (instance: object) => unknown;

export type Steps = ReadonlyArray<'firstChild' | 'nextSibling'>;

export type Fill = {
  readonly steps: Steps;
} & (
  | { readonly kind: 'text'; readonly read: Draws }
  | {
      readonly kind: 'attribute' | 'property' | 'field';
      readonly name: string;
      readonly read: Draws;
    }
  | {
      readonly kind: 'children';
      readonly read: Draws;
      readonly view: Templated;
    }
);

interface Listens {
  readonly steps: Steps;
  readonly type: string;
  readonly handler: Read<any>;
}

export interface Template {
  readonly element: Element;
  readonly fills: ReadonlyArray<Fill>;
  readonly listens: ReadonlyArray<Listens>;
}

export const EVENTS: ReadonlyArray<string> = [
  'change',
  'click',
  'dblclick',
  'input',
  'keydown',
  'keyup',
  'pointerdown',
  'pointerup',
  'submit',
];

export const walk = (from: Node, steps: Steps): Node => {
  let node = from;
  for (const step of steps) node = node[step]!;
  return node;
};

const stepsTo = (root: Node, node: Node): Steps => {
  const steps: Array<Steps[number]> = [];
  for (let at = node; at !== root; at = at.parentNode!) {
    for (let left = at.previousSibling; left; left = left.previousSibling)
      steps.unshift('nextSibling');
    steps.unshift('firstChild');
  }
  return steps;
};

const FIELDS: ReadonlyArray<string> = ['value', 'checked'];

const ATTRIBUTE = /\s([@.]?[\w-]+)=$/;
const MARK = 'kabuki-hole-';

const marked = (strings: ReadonlyArray<string>): string =>
  strings
    .map((string, at) => {
      if (at === strings.length - 1) return string;
      const named = ATTRIBUTE.exec(string);
      return named
        ? `${string.slice(0, named.index)} ${MARK}${at}="${named[1]}"`
        : `${string}<!--${MARK}${at}-->`;
    })
    .join('');

interface Found {
  readonly at: number;
  readonly node: Node;
  readonly name?: string;
}

const findHoles = (element: Element): ReadonlyArray<Found> => {
  const found: Array<Found> = [];
  const walker = document.createTreeWalker(
    element,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_COMMENT,
  );
  for (let node: Node | null = element; node; node = walker.nextNode()) {
    if (node instanceof Comment) {
      if (node.data.startsWith(MARK))
        found.push({ at: Number(node.data.slice(MARK.length)), node });
      continue;
    }
    const holder = node as Element;
    for (const { name, value } of Array.from(holder.attributes))
      if (name.startsWith(MARK)) {
        found.push({ at: Number(name.slice(MARK.length)), node, name: value });
        holder.removeAttribute(name);
      }
  }
  return found;
};

const refuse = (why: string): never => {
  throw new TypeError(`[@kestack/kabuki] a template ${why}`);
};

export const html = (
  strings: ReadonlyArray<string>,
  ...holes: ReadonlyArray<Hole<any>>
): Template => {
  const template = document.createElement('template');
  template.innerHTML = marked(strings).trim();
  const element = template.content.firstElementChild;
  if (!element || template.content.childNodes.length !== 1)
    return refuse('is one element');
  const found = findHoles(element);
  if (found.length !== holes.length)
    refuse('has its holes as text, or as the whole value of an attribute');
  const fills: Array<Fill> = [];
  const fields: Array<Fill> = [];
  const listens: Array<Listens> = [];
  const heard: Array<Node> = [];
  const lists: Array<Node> = [];
  for (const { at, node, name } of found) {
    const hole = holes[at]!;
    const steps = stepsTo(element, node);
    if (hole instanceof ChildrenHole) {
      if (name !== undefined) refuse('cannot draw Children in an attribute');
      lists.push(node);
      fills.push({
        kind: 'children',
        steps,
        read: hole.of as Draws,
        view: hole.view,
      });
    } else if (name === undefined) {
      (node as Comment).replaceWith(document.createTextNode(' '));
      fills.push({ kind: 'text', steps, read: hole as Draws });
    } else if (name.startsWith('@')) {
      const type = name.slice(1);
      if (!EVENTS.includes(type)) refuse(`cannot listen for "${type}"`);
      heard.push(node);
      listens.push({ steps, type, handler: hole });
    } else if (name.startsWith('.')) {
      const property = name.slice(1);
      const read = hole as Draws;
      if (FIELDS.includes(property))
        fields.push({ kind: 'field', steps, name: property, read });
      else fills.push({ kind: 'property', steps, name: property, read });
    } else {
      fills.push({ kind: 'attribute', steps, name, read: hole as Draws });
    }
  }
  for (const list of lists)
    for (const node of heard)
      if (
        list.parentNode!.contains(node) &&
        list.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING
      )
        refuse('cannot listen after Children in the same element');
  return {
    element,
    fills: [...fills, ...fields],
    listens: listens.reverse(),
  };
};
