import type { Hooks, VNode } from 'snabbdom';
import { addNS } from 'snabbdom/build/h.js';
import { isPart, nodeOf, ownedBy, rootOf } from './node.ts';
import type { Drawn, Heard, PartNode, Spec } from './node.ts';

declare const SELF: unique symbol;

/**
 * What every reader takes first, such as `readChild`: the `self` a View was
 * handed, or the one `View.part` hands.
 *
 * It says which View reads, so that one is drawn again when what it read
 * changes. Pass it as it is, never a copy.
 */
export interface Self {
  readonly [SELF]?: never;
}

export interface Stage {
  readonly onPage: boolean;
  readonly settled: boolean;
  mark(part: Part): void;
  awaitSettled(part: Part): void;
  later(part: Part, run: () => void): void;
  entered(part: Part): void;
  patch(was: VNode, now: VNode): void;
  failed(part: Part, error: unknown): void;
}

type Follow = (changed: () => void) => () => void;

export interface Key<T> {
  readonly name: string;
  readonly '~type'?: T;
}

export const keyFor = <T>(name: string): Key<T> => ({ name });

interface Kept {
  readonly value: unknown;
  readonly end: ((value: never) => void) | undefined;
  asked: number;
}

const endKept = ({ value, end }: Kept) => end?.(value as never);

const sameItems = (a: ReadonlyArray<unknown>, b: ReadonlyArray<unknown>) =>
  a.length === b.length && a.every((value, at) => Object.is(value, b[at]));

let made = 0;

export class Part {
  readonly stage: Stage;
  readonly parent: Part | undefined;
  readonly depth: number;
  ended = false;
  catches: ((error: unknown) => void) | undefined;

  readonly #id = made++;
  readonly #name: string;
  readonly #key: PropertyKey | undefined;
  readonly #ns: string | undefined;
  readonly #outer: Part | undefined;
  #inner: Part | undefined;
  #spec: Spec;
  #node: PartNode;
  #root!: Heard;
  #forced = true;
  #changed: Array<() => boolean> = [];
  readonly #kept = new Map<unknown, Kept>();
  #draws = 0;
  #unnamed = 0;
  #given: Map<Key<any>, unknown> | undefined;

  constructor(
    stage: Stage,
    node: PartNode,
    parent: Part | undefined,
    outer?: Part,
  ) {
    this.stage = stage;
    this.parent = parent;
    this.depth = parent ? parent.depth + 1 : 0;
    this.#name = node.data.part.name;
    this.#key = node.key;
    this.#ns = node.data.ns;
    this.#spec = node.data.part;
    this.#spec.live = this;
    this.#node = node;
    this.#outer = outer;
  }

  get root(): VNode {
    return this.#top.#root;
  }

  get settled(): boolean {
    if (!this.stage.settled) this.stage.awaitSettled(this);
    return this.stage.settled;
  }

  provide<T>(key: Key<T>, value: T): void {
    (this.#given ??= new Map()).set(key, value);
  }

  find<T>(key: Key<T>): T | undefined {
    return this.#given?.has(key)
      ? (this.#given.get(key) as T)
      : this.parent?.find(key);
  }

  keep<T>(key: unknown, make: () => T, end?: (value: T) => void): T {
    const kept = this.#kept.get(key);
    if (kept) {
      kept.asked = this.#draws;
      return kept.value as T;
    }
    const value = make();
    this.#kept.set(key, { value, end, asked: this.#draws });
    return value;
  }

  keepNext<T>(kind: string, make: () => T): T {
    return this.keep(`${kind}:${this.#unnamed++}`, make);
  }

  watch(follow: Follow, changed: () => boolean): void {
    this.#changed.push(changed);
    if (this.stage.onPage)
      this.keep(
        follow,
        () => follow(() => this.stage.mark(this)),
        (leave) => leave(),
      );
  }

  once(key: unknown, start: () => (() => void) | void): void {
    this.keep(
      key,
      () => {
        const run: { stop?: (() => void) | void; gone?: boolean } = {};
        this.later(() => {
          if (!run.gone) run.stop = start();
        });
        return run;
      },
      (run) => {
        run.gone = true;
        run.stop?.();
      },
    );
  }

  later(run: () => void): void {
    this.stage.later(this, run);
  }

  drawAgain(): void {
    this.#forced = true;
    this.stage.mark(this);
  }

  get stale(): boolean {
    if (this.ended) return false;
    if (this.#forced) return true;
    try {
      return this.#changed.some((changed) => changed());
    } catch {
      return true;
    }
  }

  enter(): void {
    let drawn = rootOf(null);
    try {
      drawn = this.#draw();
    } catch (error) {
      this.stage.failed(this, error);
    }
    this.#own(drawn);
    if (this.#outer) return;
    const node = this.#node;
    this.#root.data?.hook?.init?.(this.#root);
    const { data, sel, children, text } = this.#root;
    const { hook, part } = node.data;
    Object.assign(node.data, data, { hook, part });
    node.sel = sel;
    node.children = children;
    node.text = text;
    this.stage.entered(this);
  }

  placed(): void {
    const node: Heard & PartNode = this.#node;
    const root = this.#root;
    const { hook, part, on } = node.data;
    root.elm = node.elm;
    root.listener = node.listener;
    node.sel = this.#name;
    node.data = { hook, part };
    if (this.#ns !== undefined) node.data.ns = this.#ns;
    if (on) node.data.on = on;
    node.children = undefined;
    node.text = undefined;
  }

  carry(was: PartNode, now: PartNode): void {
    const { on } = was.data;
    if (on) now.data.on = on;
    this.#node = now;
    this.#take(now.data.part);
  }

  leave(): void {
    const node: Heard = this.#node;
    const { data, children, listener } = this.#root;
    node.data = data;
    node.children = children;
    node.listener = listener;
    data?.hook?.destroy?.(node);
    this.end();
  }

  redraw(): void {
    let node: VNode;
    try {
      node = this.#draw();
    } catch (error) {
      this.stage.failed(this, error);
      return;
    }
    const was = this.#inner;
    if (
      was &&
      isPart(node) &&
      node.sel === was.#name &&
      node.key === was.#key
    ) {
      was.#take(node.data.part);
      return;
    }
    const top = this.#top;
    const old = top.#root;
    this.#inner = undefined;
    this.#own(node);
    try {
      this.stage.patch(old, top.#root);
    } finally {
      top.#node.elm = top.#root.elm;
      was?.end();
    }
  }

  end(): void {
    if (this.ended) return;
    this.ended = true;
    this.#kept.forEach(endKept);
    this.#kept.clear();
    this.#inner?.end();
  }

  get #top(): Part {
    return this.#outer ? this.#outer.#top : this;
  }

  #draw(): VNode {
    const { draw, args } = this.#spec;
    this.#draws += 1;
    this.#unnamed = 0;
    this.#changed = [];
    this.#forced = false;
    let drawn: VNode;
    try {
      drawn = ownedBy(rootOf(draw(this, ...args)), this);
    } catch (error) {
      this.#forced = true;
      throw error;
    }
    for (const [key, kept] of this.#kept)
      if (kept.asked !== this.#draws) {
        this.#kept.delete(key);
        endKept(kept);
      }
    return drawn;
  }

  #own(node: VNode): void {
    if (isPart(node)) {
      this.#inner = new Part(this.stage, node, this, this);
      this.#inner.enter();
      return;
    }
    const top = this.#top;
    const ns = top.#ns;
    node.data ??= {};
    node.key = `${this.#id}:${String(node.data.key)}`;
    if (ns !== undefined) addNS(node.data, node.children, node.sel);
    top.#root = node;
  }

  #take(spec: Spec): void {
    const was = this.#spec;
    this.#spec = spec;
    spec.live = this;
    if (spec.draw === was.draw && sameItems(spec.args, was.args)) return;
    this.drawAgain();
  }
}

const liveOf = (node: VNode): Part => (node as PartNode).data.part.live!;

const hooksOf = (node: VNode): Hooks => liveOf(node).root.data?.hook ?? {};

export const enter = (node: PartNode, stage?: Stage): void => {
  const { live, parent } = node.data.part;
  if (live) return;
  const on = stage ?? parent?.stage;
  if (!on)
    throw new Error(
      '[@kestack/kabuki] a View is drawn by `mount`, `hydrate` or `html`, never by a patch function of your own, and never inside a `thunk`',
    );
  new Part(on, node, parent).enter();
};

const hooks: Hooks = {
  init: (node) => enter(node as PartNode),
  create: (none, node) => hooksOf(node).create?.(none, node),
  insert: (node) => hooksOf(node).insert?.(node),
  prepatch: (was, now) => {
    if (was !== now) liveOf(was).carry(was as PartNode, now as PartNode);
  },
  destroy: (node) => liveOf(node).leave(),
};

export const part = <Args extends ReadonlyArray<unknown>>(
  name: Spec['name'],
  draw: (part: Part, ...args: Args) => Drawn,
  args: Args,
  key?: PropertyKey,
): PartNode => nodeOf({ name, draw, args } as Spec, hooks, key);

const drawNode = (_part: Part, node: VNode): Drawn => node;

export const rootPart = (node: VNode): PartNode =>
  part('kabuki-root', drawNode, [node]);

const parts = new WeakMap<object, Part>();

export const handTo = <S extends object>(part: Part, self: S): S => {
  parts.set(self, part);
  return self;
};

export const partOf = (self: object): Part => {
  const part = parts.get(self);
  if (!part)
    throw new Error(
      '[@kestack/kabuki] pass the `self` a View was handed as it is, not a copy of it',
    );
  return part;
};
