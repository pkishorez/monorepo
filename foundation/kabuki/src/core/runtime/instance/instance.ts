import { Effect } from 'effect';
import type {
  ActorDefinition,
  AnyHeld,
  Listed,
  Sent,
  Tagged,
} from '../../actor/index.ts';
import {
  childPath,
  emptyData,
  heldFrom,
  instanceFrom,
  isMany,
} from '../../snapshot/index.ts';
import type { Instance, Kept, Path } from '../../snapshot/index.ts';
import type { From } from '../../snapshot/index.ts';
import type { Tried } from './update.ts';
import { Stopped, stopped } from './effects/index.ts';
import type {
  Answering,
  Effects,
  Host,
  WorkerStatus,
} from './effects/index.ts';

export interface Tree {
  readonly root: ActorDefinition;
  readonly running: () => boolean;
  readonly gone: () => boolean;
  readonly now: () => number;
  readonly post: (to: Live, message: Tagged, from: From) => Sent;
  readonly attempt: (to: Live, message: Tagged) => Tried;
  readonly drained: (listener: () => void) => () => void;
  readonly host: Host | undefined;
}

export interface Own {
  readonly model: unknown;
  readonly state: Tagged;
  readonly props: unknown;
  readonly kept: Readonly<Record<string, Kept | undefined>> | undefined;
}

export type Children = Readonly<Record<string, Live | ReadonlyArray<Live>>>;

const OUTSIDE: From = { kind: 'outside' };

const NO_CHILDREN: Children = Object.freeze({});

export class Live {
  readonly definition: ActorDefinition;
  readonly path: Path;
  readonly key?: string;
  readonly parent: Live | undefined;
  readonly slot: string;
  readonly tree: Tree;
  model: unknown;
  state: Tagged;
  props: unknown;
  kept: Own['kept'];
  children: Children = NO_CHILDREN;
  stopped = false;
  effects: Effects | undefined;

  #held: AnyHeld | undefined;
  #snapshot: Instance | undefined;
  #shown: Instance['children'] | undefined;
  listed: Readonly<Record<string, Listed>> | undefined;
  #byPath: Map<string, Live> | undefined;
  #operations:
    | Readonly<Record<string, (args?: unknown) => Answering>>
    | undefined;
  #firstListener: (() => void) | null | undefined;
  #moreListeners: Set<() => void> | undefined;

  constructor(
    tree: Tree,
    definition: ActorDefinition,
    instance: Instance,
    parent: Live | undefined,
    slot: string,
  ) {
    this.tree = tree;
    this.definition = definition;
    this.path = instance.path;
    if (instance.key !== undefined) this.key = instance.key;
    this.parent = parent;
    this.slot = slot;
    this.model = instance.model;
    this.state = instance.state;
    this.props = instance.props;
    this.kept = instance.data;
    this.#snapshot = instance;
    this.#shown = instance.children;
  }

  get _tag(): string {
    return this.state._tag;
  }

  get held(): AnyHeld {
    return (this.#held ??= heldFrom(
      this.definition,
      { model: this.model, state: this.state, props: this.props },
      this.kept,
    ));
  }

  get data(): AnyHeld['data'] {
    return this.definition.schemas.data ? this.held.data : emptyData;
  }

  get workers(): ReadonlyArray<WorkerStatus> {
    return this.stopped ? [] : (this.effects?.workers() ?? []);
  }

  get operations(): Readonly<Record<string, (args?: unknown) => Answering>> {
    return (this.#operations ??= Object.fromEntries(
      Object.entries(this.definition.operations).map(([name, { stream }]) => [
        name,
        (args?: unknown) =>
          Effect.suspend(() =>
            this.stopped || !this.effects
              ? stopped(stream, this.path, name)
              : this.effects.operation(name, args),
          ),
      ]),
    ));
  }

  child(slot: string, key: string): Live | undefined {
    if (!Object.hasOwn(this.children, slot)) return undefined;
    if (!Array.isArray(this.children[slot])) return undefined;
    const state = this.definition.lasting.includes(slot)
      ? undefined
      : this.state._tag;
    return this.childAt(childPath(this.path, state, slot, key));
  }

  childAt(path: string): Live | undefined {
    if (!this.#byPath) {
      this.#byPath = new Map();
      for (const held of Object.values(this.children))
        for (const child of listOf(held)) this.#byPath.set(child.path, child);
    }
    return this.#byPath.get(path);
  }

  check(message: Tagged): void {
    this.definition.check.message(
      message,
      `Message ${JSON.stringify(message._tag)}`,
    );
  }

  readonly send = (message: Tagged, from: From = OUTSIDE): Sent => {
    if (this.stopped) return 'refused';
    try {
      this.check(message);
    } catch {
      return 'refused';
    }
    if (!this.tree.running()) return 'refused';
    return this.tree.post(this, message, from);
  };

  try(message: Tagged): Tried {
    return this.tree.attempt(this, message);
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    if (this.#firstListener === undefined) {
      this.#firstListener = listener;
      return () => {
        this.#firstListener = null;
      };
    }
    const once = () => listener();
    const more = (this.#moreListeners ??= new Set());
    more.add(once);
    return () => void more.delete(once);
  };

  until(test: (instance: Live) => boolean): Effect.Effect<Live, Stopped> {
    return Effect.callback<Live, Stopped>((resume) => {
      let done = false;
      const leave: Array<() => void> = [];
      const finish = (exit: Effect.Effect<Live, Stopped>) => {
        done = true;
        leave.forEach((unsubscribe) => unsubscribe());
        resume(exit);
      };
      const check = () => {
        if (done) return;
        if (this.stopped)
          return finish(Effect.fail(new Stopped({ instance: this.path })));
        let passed: boolean;
        try {
          passed = test(this);
        } catch (error) {
          return finish(Effect.die(error));
        }
        if (passed) finish(Effect.succeed(this));
      };
      check();
      if (done) return;
      leave.push(this.subscribe(check), this.tree.drained(check));
      return Effect.sync(() => leave.forEach((unsubscribe) => unsubscribe()));
    });
  }

  snapshot(): Instance {
    if (this.#snapshot) return this.#snapshot;
    return (this.#snapshot = instanceFrom(
      this.definition,
      this.path,
      this.key,
      this,
      this.#shownChildren(),
      this.kept,
    ));
  }

  #shownChildren(): Instance['children'] {
    const before = this.#shown ?? {};
    let same = Object.keys(before).length === Object.keys(this.children).length;
    const shown: Record<string, Instance | ReadonlyArray<Instance>> = {};
    for (const [slot, held] of Object.entries(this.children)) {
      const was = Object.hasOwn(before, slot) ? before[slot] : undefined;
      if (Array.isArray(held)) {
        const list = (held as ReadonlyArray<Live>).map((child) =>
          child.snapshot(),
        );
        const old = was && isMany(was) ? was : undefined;
        shown[slot] =
          old &&
          old.length === list.length &&
          old.every((child, index) => child === list[index])
            ? old
            : list;
      } else shown[slot] = (held as Live).snapshot();
      if (shown[slot] !== was) same = false;
    }
    return (this.#shown = same ? before : shown);
  }

  notify(): void {
    const first = this.#firstListener;
    first?.();
    this.#moreListeners?.forEach((listener) => listener());
  }

  write(own: Own, held: AnyHeld): void {
    this.model = own.model;
    this.state = own.state;
    this.props = own.props;
    this.kept = own.kept;
    this.#held = held;
    this.forget();
  }

  hold(children: Children): void {
    if (sameChildren(this.children, children)) return;
    this.children = children;
    this.#byPath = undefined;
    this.forget();
  }

  become(instance: Instance, children: Children): void {
    this.model = instance.model;
    this.state = instance.state;
    this.props = instance.props;
    this.kept = instance.data;
    this.#held = undefined;
    this.children = children;
    this.#byPath = undefined;
    this.#shown = instance.children;
    this.#snapshot = instance;
    this.listed = undefined;
  }

  forget(): void {
    if (!this.#snapshot) return;
    this.#snapshot = undefined;
    this.parent?.forget();
  }
}

export const listOf = (
  held: Live | ReadonlyArray<Live> | undefined,
): ReadonlyArray<Live> =>
  held === undefined
    ? []
    : Array.isArray(held)
      ? (held as ReadonlyArray<Live>)
      : [held as Live];

const sameChildren = (a: Children, b: Children): boolean => {
  if (a === b) return true;
  const slots = Object.keys(a);
  if (slots.length !== Object.keys(b).length) return false;
  return slots.every((slot) => {
    if (!Object.hasOwn(b, slot)) return false;
    if (a[slot] === b[slot]) return true;
    const was = listOf(a[slot]);
    const now = listOf(b[slot]);
    return (
      Array.isArray(a[slot]) === Array.isArray(b[slot]) &&
      was.length === now.length &&
      was.every((child, index) => child === now[index])
    );
  });
};

export const build = (
  tree: Tree,
  definition: ActorDefinition,
  instance: Instance,
  parent?: Live,
  slot = '',
): Live => {
  const live = new Live(tree, definition, instance, parent, slot);
  live.children = childrenOf(tree, live, instance, () => undefined);
  return live;
};

export const childrenOf = (
  tree: Tree,
  parent: Live,
  instance: Instance,
  reuse: (child: Instance, definition: ActorDefinition) => Live | undefined,
): Children => {
  const shown = Object.entries(instance.children);
  if (shown.length === 0) return NO_CHILDREN;
  const slots = parent.definition.children[instance.state._tag] ?? {};
  const children: Record<string, Live | ReadonlyArray<Live>> = {};
  for (const [slot, held] of shown) {
    const definition = Object.hasOwn(slots, slot)
      ? slots[slot]!.definition
      : undefined;
    if (!definition)
      throw new TypeError(
        `[@kestack/kabuki] ${instance.path} holds a Child "${slot}" that ${instance.state._tag} does not Invoke`,
      );
    const one = (child: Instance) =>
      reuse(child, definition) ?? build(tree, definition, child, parent, slot);
    children[slot] = isMany(held) ? held.map(one) : one(held);
  }
  return children;
};
