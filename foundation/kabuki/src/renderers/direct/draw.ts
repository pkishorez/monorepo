import type { Held } from '../../shared/app/index.ts';
import { walk } from './template.ts';
import type { Template, Templated } from './template.ts';

const DRAWN: unique symbol = Symbol('@kestack/kabuki/Drawn');

interface Root extends Element {
  [DRAWN]?: Drawn;
}

let changed: Array<Drawn> = [];

const flush = () => {
  const now = changed;
  changed = [];
  for (const drawn of now)
    try {
      drawn.draw();
    } catch (error) {
      queueMicrotask(() => {
        throw error;
      });
    }
};

export class Drawn {
  readonly #instance: Held;
  readonly #view: Templated;
  readonly #leave: () => void;
  #waits = false;
  #left = false;
  #template!: Template;
  #nodes!: ReadonlyArray<Node | List>;
  #last!: Array<unknown>;
  element!: Root;

  constructor(instance: Held, view: Templated) {
    this.#instance = instance;
    this.#view = view;
    this.#make(view.templateFor(instance.state._tag));
    this.#leave = instance.subscribe(() => this.#mark());
  }

  draw(): void {
    this.#waits = false;
    if (this.#left || this.#instance.stopped) return;
    const template = this.#view.templateFor(this.#instance.state._tag);
    if (template === this.#template) {
      fill(template, this.#nodes, this.#last, this.#instance);
      return;
    }
    const was = this.element;
    const nodes = this.#nodes;
    this.#make(template);
    leaveLists(nodes);
    was.replaceWith(this.element);
  }

  hear(path: ReadonlyArray<EventTarget>, event: Event): void {
    const template = this.#template;
    for (const { type, steps, handler } of template.listens) {
      if (type !== event.type) continue;
      if (!path.includes(walk(this.element, steps))) continue;
      if (this.#view.templateFor(this.#instance.state._tag) !== template)
        return;
      try {
        handler(this.#self(), event);
      } finally {
        this.#mark();
      }
    }
  }

  leave(): void {
    this.#left = true;
    this.#leave();
    leaveLists(this.#nodes);
  }

  #mark(): void {
    if (this.#waits || this.#left || this.#instance.stopped) return;
    this.#waits = true;
    if (changed.push(this) === 1) queueMicrotask(flush);
  }

  #make(template: Template): void {
    const { element, fills, listens } = template;
    const root = element.cloneNode(true) as Root;
    const nodes: Array<Node | List> = [];
    for (const { steps } of fills) nodes.push(walk(root, steps));
    for (let at = 0; at < fills.length; at++) {
      const fill = fills[at]!;
      if (fill.kind === 'children')
        nodes[at] = new List(nodes[at] as Comment, fill.view);
    }
    const last: Array<unknown> = [];
    try {
      fill(template, nodes, last, this.#instance);
    } catch (error) {
      leaveLists(nodes);
      throw error;
    }
    this.#nodes = nodes;
    this.#template = template;
    this.#last = last;
    this.element = root;
    if (listens.length > 0) root[DRAWN] = this;
  }

  #self(): object {
    const instance = this.#instance;
    const { path, model, state, props, data, children } = instance;
    return {
      _tag: state._tag,
      path,
      model,
      state,
      props,
      data,
      children,
      send: (message: Parameters<Held['send']>[0]) =>
        void instance.send(message, { kind: 'view', instance: path }),
    };
  }
}

const fill = (
  { fills }: Template,
  nodes: ReadonlyArray<Node | List>,
  last: Array<unknown>,
  instance: Held,
): void => {
  for (let at = 0; at < fills.length; at++) {
    const each = fills[at]!;
    const value = each.read(instance);
    const node = nodes[at]!;
    if (each.kind === 'field') {
      if (Reflect.get(node, each.name) !== value)
        Reflect.set(node, each.name, value);
      continue;
    }
    if (value === last[at] && at in last) continue;
    if (node instanceof List) node.show(value as Shown);
    else if (each.kind === 'text')
      (node as Text).data = isNothing(value) ? '' : String(value);
    else if (each.kind === 'property') Reflect.set(node, each.name, value);
    else if (each.kind === 'attribute')
      if (isNothing(value)) (node as Element).removeAttribute(each.name);
      else
        (node as Element).setAttribute(
          each.name,
          value === true ? '' : String(value),
        );
    last[at] = value;
  }
};

const leaveLists = (nodes: ReadonlyArray<Node | List>): void => {
  for (const node of nodes) if (node instanceof List) node.leave();
};

const isNothing = (value: unknown): boolean =>
  value === undefined || value === null || value === false;

export const hear = (event: Event): void => {
  const path = event.composedPath();
  for (const at of path) {
    if (at === event.currentTarget) return;
    (at as Root)[DRAWN]?.hear(path, event);
  }
};

type Shown = Held | ReadonlyArray<Held> | undefined;

const listOf = (shown: Shown): ReadonlyArray<Held> =>
  shown === undefined
    ? []
    : Array.isArray(shown)
      ? (shown as ReadonlyArray<Held>)
      : [shown as Held];

class List {
  readonly #end: Comment;
  readonly #view: Templated;
  #instances: ReadonlyArray<Held> = [];
  #drawn: ReadonlyArray<Drawn> = [];

  constructor(end: Comment, view: Templated) {
    this.#end = end;
    this.#view = view;
  }

  show(shown: Shown): void {
    const was = this.#instances;
    const old = this.#drawn;
    const next = listOf(shown);
    const drawn: Array<Drawn> = Array.from({ length: next.length });
    let from = 0;
    let wasTo = was.length;
    let to = next.length;
    let before: Node = this.#end;
    while (from < wasTo && from < to && was[from] === next[from]) {
      drawn[from] = old[from]!;
      from++;
    }
    while (wasTo > from && to > from && was[wasTo - 1] === next[to - 1]) {
      drawn[--to] = old[--wasTo]!;
      before = drawn[to]!.element;
    }
    const places = new Map<Held, number>();
    if (from < wasTo)
      for (let at = from; at < to; at++) places.set(next[at]!, at);
    const stays: Array<number> = [];
    const gone: Array<Drawn> = [];
    for (let at = from; at < wasTo; at++) {
      const place = places.get(was[at]!);
      if (place === undefined) gone.push(old[at]!);
      else {
        drawn[place] = old[at]!;
        stays.push(place);
      }
    }
    this.#make(next, drawn, from, to);
    this.#remove(gone);
    this.#arrange(drawn, from, to, before, stays);
    this.#instances = next;
    this.#drawn = drawn;
  }

  leave(): void {
    for (const drawn of this.#drawn) drawn.leave();
  }

  #make(
    next: ReadonlyArray<Held>,
    drawn: Array<Drawn>,
    from: number,
    to: number,
  ): void {
    const made: Array<Drawn> = [];
    try {
      for (let at = from; at < to; at++)
        if (!drawn[at])
          made.push((drawn[at] = new Drawn(next[at]!, this.#view)));
    } catch (error) {
      for (const one of made) one.leave();
      throw error;
    }
  }

  #remove(gone: ReadonlyArray<Drawn>): void {
    for (const drawn of gone) drawn.leave();
    const parent = this.#end.parentNode!;
    if (gone.length > 0 && parent.childNodes.length === gone.length + 1)
      parent.replaceChildren(this.#end);
    else for (const { element } of gone) element.remove();
  }

  #arrange(
    drawn: ReadonlyArray<Drawn>,
    from: number,
    to: number,
    end: Node,
    stays: ReadonlyArray<number>,
  ): void {
    const still = longestRun(stays);
    let before = end;
    for (let at = to - 1; at >= from; at--) {
      const { element } = drawn[at]!;
      if (still.at(-1) === at) still.pop();
      else this.#end.parentNode!.insertBefore(element, before);
      before = element;
    }
  }
}

const longestRun = (places: ReadonlyArray<number>): Array<number> => {
  const ends: Array<number> = [];
  const back: Array<number | undefined> = [];
  places.forEach((place, at) => {
    let low = 0;
    let high = ends.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (places[ends[middle]!]! < place) low = middle + 1;
      else high = middle;
    }
    back.push(ends[low - 1]);
    ends[low] = at;
  });
  const run: Array<number> = [];
  for (let at = ends.at(-1); at !== undefined; at = back[at])
    run.push(places[at]!);
  return run.reverse();
};
