import { placed } from '../../../../shared/app/index.ts';
import type { Held } from '../../../../shared/app/index.ts';
import { Reaction, longestRun } from '../../shared/index.ts';
import type { Children, Content, Part } from './html.ts';
import { Events, setField } from './events.ts';
import { field, branch, write, inSvg } from './template.ts';
import type { Binding, Template, TextBinding } from './template.ts';
import type { ViewOf } from './view.ts';

export interface Self {
  readonly place: Drawn;
}

const nodeAt = (root: Node, path: readonly number[]) => {
  let node = root;
  for (const index of path)
    node = index === 0 ? node.firstChild! : node.childNodes[index]!;
  return node;
};

const release = (template: Template, values: readonly unknown[]) => {
  for (const index of template.partIndices)
    (values[index] as Part | undefined)?.leave?.();
};
export class Drawn extends Reaction {
  #template!: Template;
  #nodes!: Node[];
  #last!: unknown[];

  #first!: Node;
  #end!: Node;
  #forget: (() => void) | undefined;
  constructor(
    instance: Held,
    readonly view: ViewOf<any>,
    readonly events: Events,
    live: boolean,
    readonly parent?: Drawn,
    readonly failed?: (error: unknown) => void,
    readonly svg = false,
  ) {
    super(instance, live);
    this.subscribe();
    try {
      this.#make(view.templateFor(instance.state._tag, svg));
    } catch (error) {
      super.leave();
      throw error;
    }
    if (events.inspect && parent?.instance !== instance) {
      const elements = () => {
        const found: Element[] = [];
        for (
          let node: Node | null = this.#first;
          node;
          node = node.nextSibling
        ) {
          if (node instanceof Element) found.push(node);
          if (node === this.#end) break;
        }
        return found;
      };
      this.#forget = placed(instance, {
        boxes: () =>
          elements().flatMap((el) =>
            Array.from(el.getClientRects(), ({ x, y, width, height }) => ({
              x,
              y,
              width,
              height,
            })),
          ),
        reveal: () => elements()[0]?.scrollIntoView({ block: 'nearest' }),
      });
    }
  }
  get first() {
    return this.#first;
  }
  get active() {
    return (
      !this.left &&
      this.live &&
      !this.instance.stopped &&
      this.view.templateFor(this.instance.state._tag, this.svg) ===
        this.#template
    );
  }
  after(run: () => void) {
    const nodes = this.#nodes;
    queueMicrotask(() => {
      if (!this.left && nodes === this.#nodes) run();
    });
  }
  draw() {
    if (!this.begin()) return;
    try {
      const template = this.view.templateFor(
        this.instance.state._tag,
        this.svg,
      );
      if (!this.update(template !== this.#template)) return;
      if (template === this.#template) {
        this.#fill(false);
        return;
      }
      const old = this.#first,
        end = this.#end,
        templateBefore = this.#template,
        valuesBefore = this.#last;
      this.#make(template);
      this.insert(old);
      release(templateBefore, valuesBefore);
      remove(old, end);
    } catch (error) {
      this.invalidate();
      if (!this.failed) throw error;
      this.failed(error);
    }
  }
  insert(before: Node) {
    const parent = before.parentNode!;
    let node = this.#first;
    for (;;) {
      const next = node.nextSibling;
      parent.insertBefore(node, before);
      if (node === this.#end) return;
      node = next!;
    }
  }
  remove() {
    this.leave();
    remove(this.#first, this.#end);
  }
  override leave() {
    if (this.left) return;
    super.leave();
    this.#forget?.();
    release(this.#template, this.#last);
  }
  #make(template: Template) {
    const root = template.root.cloneNode(true);
    const nodes = template.bindings.map(({ path }) => nodeAt(root, path));
    const old = this.#template,
      previous = this.#nodes,
      last = this.#last;
    this.#template = template;
    this.#nodes = nodes;
    this.#last = template.bindings.map(() => undefined);
    try {
      this.#fill(true);
    } catch (error) {
      release(this.#template, this.#last);
      this.unwatch();
      this.#template = old;
      this.#nodes = previous;
      this.#last = last;
      throw error;
    }
    if (root instanceof DocumentFragment) {
      this.#first = root.insertBefore(
        document.createComment(''),
        root.firstChild,
      );
      this.#end = root.appendChild(document.createComment(''));
    } else this.#first = this.#end = root;
  }
  #fill(first: boolean) {
    const bindings = this.#template.bindings;
    for (let i = 0; i < bindings.length; i++) {
      const { binding: b } = bindings[i]!;
      const node = this.#nodes[i]!;
      switch (b.kind) {
        case 'text': {
          const next = b.value(this.self);
          if (first || !Object.is(next, this.#last[i])) {
            write(node, 'text', '', next);
            this.#last[i] = next;
          }
          break;
        }
        case 'attr':
        case 'prop':
        case 'style': {
          const next =
            typeof b.value === 'function' ? b.value(this.self) : b.value;
          if (b.kind === 'prop' && field(b.name)) {
            if (first) this.events.field(node as Element, this);
            setField(node as Element, b.name, next);
          } else if (first || !Object.is(next, this.#last[i])) {
            write(node, b.kind, b.name, next);
            this.#last[i] = next;
          }
          break;
        }
        default:
          if (first) this.#last[i] = this.#part(b, node);
          (this.#last[i] as Part | undefined)?.update?.();
      }
    }
    this.releaseSelf();
  }
  #part(
    b: Exclude<Binding, { kind: 'text' | 'attr' | 'prop' | 'style' }>,
    node: Node,
  ): Part | undefined {
    switch (b.kind) {
      case 'event':
        return this.events.on(node as Element, this, b.name, b.handler);
      case 'attach':
        return b.attach(this, node as Element);
      case 'region':
        return b.attach(this, node as Comment);
      case 'single':
        return new SingleChild(this, node as Comment, b);
      case 'list':
        return new List(this, node as Comment, b);
    }
  }
  slot(end: Comment, host?: Element, failed = this.failed) {
    const events = host ? new Events(host, this.events.inspect) : this.events;
    let current: Drawn | InlineBranch | undefined;
    let previous: Content;
    return {
      show: (content: Content, mode?: 'conditional') => {
        if (content === previous) {
          if (current instanceof InlineBranch) current.update(this);
          return;
        }
        if (content == null || content === false) {
          current?.remove();
          current = undefined;
          previous = content;
          return;
        }
        const svg = inSvg(end.parentElement, this.svg);
        const template = branch(content, svg);
        const inline = mode === 'conditional' && template.inline;
        const next = inline
          ? new InlineBranch(template.root, inline.text, this)
          : new Drawn(
              this.instance,
              { actor: this.view.actor, templateFor: () => template },
              events,
              this.live,
              this,
              failed,
              svg,
            );
        next.insert(end);
        current?.remove();
        current = next;
        previous = content;
      },
      leave: () => {
        current?.remove();
        current = undefined;
        previous = undefined;
        if (host) events.leave();
      },
    };
  }
}

class InlineBranch {
  readonly #root: Node;
  readonly #text: Node | undefined;
  #last: unknown;

  constructor(
    root: Node,
    readonly binding: TextBinding | undefined,
    owner: Drawn,
  ) {
    this.#root = root.cloneNode(true);
    if (binding) {
      this.#text = nodeAt(this.#root, binding.path);
      this.update(owner);
    }
  }

  update(owner: Drawn) {
    if (!this.binding || !this.#text) return;
    const next = this.binding.read(owner.self);
    if (Object.is(next, this.#last)) return;
    write(this.#text, 'text', '', next);
    this.#last = next;
  }

  insert(before: Node) {
    before.parentNode!.insertBefore(this.#root, before);
  }

  remove() {
    this.#root.parentNode?.removeChild(this.#root);
  }
}

const remove = (first: Node, end: Node) => {
  let node = first;
  for (;;) {
    const next = node.nextSibling;
    node.parentNode?.removeChild(node);
    if (node === end) return;
    node = next!;
  }
};

class SingleChild {
  #current: Drawn | undefined;
  readonly #svg: boolean;
  constructor(
    readonly owner: Drawn,
    readonly end: Comment,
    readonly binding: Children,
  ) {
    this.#svg = inSvg(end.parentElement, owner.svg);
  }
  update() {
    const instance = this.binding.read(this.owner.self) as Held | undefined;
    if (this.#current?.instance === instance) return;
    const next =
      instance &&
      new Drawn(
        instance,
        this.binding.view,
        this.owner.events,
        this.owner.live,
        this.owner,
        this.owner.failed,
        this.#svg,
      );
    this.#current?.remove();
    next?.insert(this.end);
    this.#current = next;
  }
  leave() {
    this.#current?.leave();
  }
}

class List {
  readonly #end: Comment;
  readonly #binding: Children;
  readonly #svg: boolean;
  readonly #owner: Drawn;
  #instances: ReadonlyArray<Held> = [];
  #drawn: ReadonlyArray<Drawn> = [];

  constructor(owner: Drawn, end: Comment, binding: Children) {
    this.#owner = owner;
    this.#svg = inSvg(end.parentElement, owner.svg);
    this.#end = end;
    this.#binding = binding;
  }

  update(): void {
    const next = (this.#binding.read(this.#owner.self) ??
      []) as ReadonlyArray<Held>;
    if (next === this.#instances) return;
    const was = this.#instances;
    const old = this.#drawn;

    if (next.length === 0) {
      this.#remove(old);
      this.#instances = next;
      this.#drawn = [];
      return;
    }
    let from = 0;
    let wasTo = was.length;
    let to = next.length;
    let before: Node = this.#end;
    while (from < wasTo && from < to && was[from] === next[from]) from++;
    if (from === wasTo && from === to) {
      this.#instances = next;
      return;
    }
    const drawn = old.slice(0, from);
    while (wasTo > from && to > from && was[wasTo - 1] === next[to - 1]) {
      drawn[--to] = old[--wasTo]!;
      before = drawn[to]!.first;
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
    if (from < to) this.#make(next, drawn, from, to);
    if (gone.length) this.#remove(gone);
    if (from < to) this.#arrange(drawn, from, to, before, stays);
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
          made.push(
            (drawn[at] = new Drawn(
              next[at]!,
              this.#binding.view,
              this.#owner.events,
              this.#owner.live,
              this.#owner,
              this.#owner.failed,
              this.#svg,
            )),
          );
    } catch (error) {
      for (const one of made) one.leave();
      throw error;
    }
  }

  #remove(gone: ReadonlyArray<Drawn>): void {
    for (const drawn of gone) drawn.leave();
    const parent = this.#end.parentNode!;
    if (gone.length > 0 && parent.childNodes.length === gone.length + 1) {
      parent.replaceChildren(this.#end);
    } else for (const one of gone) one.remove();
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
      const element = drawn[at]!.first;
      if (still.at(-1) === at) still.pop();
      else drawn[at]!.insert(before);
      before = element;
    }
  }
}
