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
import { Effects, Stopped, stopped } from './effects/index.ts';
import type { Answering, Host, Place, WorkerStatus } from './effects/index.ts';

export interface Tree {
  readonly root: ActorDefinition;
  readonly running: () => boolean;
  readonly gone: () => boolean;
  readonly now: () => number;
  readonly post: (to: Live, message: Tagged, from: From) => Sent;
  readonly attempt: (to: Live, message: Tagged) => Tried;
  readonly drained: (listener: () => void) => () => void;
  readonly host: Host | undefined;
  readonly place: () => Place;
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

export interface Watcher {
  changed(): void;
}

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
  started = false;

  #effects: Effects | undefined;
  #held: AnyHeld | undefined;
  #snapshot: Instance | undefined;
  #shown: Instance['children'] | undefined;
  listed: Readonly<Record<string, Listed>> | undefined;
  #byPath: Map<string, Live> | undefined;
  #operations:
    | Readonly<Record<string, (args?: unknown) => Answering>>
    | undefined;
  #send: ((message: Tagged, from?: From) => Sent) | undefined;
  #subscribe: ((listener: () => void) => () => void) | undefined;
  #watcher: Watcher | null | undefined;
  #watchers: Set<Watcher> | undefined;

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

  get effects(): Effects | undefined {
    if (!this.started || this.#effects) return this.#effects;
    const place = this.#place();
    if (!place) return undefined;
    return (this.#effects = new Effects(
      this.tree.host!,
      this.definition,
      this,
      place,
    ));
  }

  #place(): Place | undefined {
    const { parent } = this;
    if (!parent) return this.tree.place();
    const around = parent.effects;
    return parent.definition.lasting.includes(this.slot)
      ? around?.top
      : around?.state;
  }

  get working(): Effects | undefined {
    return this.#effects;
  }

  rest(): void {
    this.started = false;
    this.#effects = undefined;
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
    return this.stopped ? [] : (this.working?.workers() ?? []);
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
      () => `Message ${JSON.stringify(message._tag)}`,
    );
  }

  get send(): (message: Tagged, from?: From) => Sent {
    return (this.#send ??= (message, from) => this.deliver(message, from));
  }

  deliver(message: Tagged, from: From = OUTSIDE): Sent {
    if (this.stopped) return 'refused';
    try {
      this.check(message);
    } catch {
      return 'refused';
    }
    if (!this.tree.running()) return 'refused';
    return this.tree.post(this, message, from);
  }

  try(message: Tagged): Tried {
    return this.tree.attempt(this, message);
  }

  get subscribe(): (listener: () => void) => () => void {
    return (this.#subscribe ??= (listener) => {
      const watcher = { changed: () => listener() };
      this.watch(watcher);
      return () => this.unwatch(watcher);
    });
  }

  watch(watcher: Watcher): void {
    if (this.#watcher === undefined) this.#watcher = watcher;
    else (this.#watchers ??= new Set()).add(watcher);
  }

  unwatch(watcher: Watcher): void {
    if (this.#watcher === watcher) this.#watcher = null;
    else this.#watchers?.delete(watcher);
  }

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
    this.#watcher?.changed();
    this.#watchers?.forEach((watcher) => watcher.changed());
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

  unshow(): void {
    this.#snapshot = undefined;
    this.#shown = undefined;
    eachKid(this, unshow);
  }

  forget(): void {
    if (!this.#snapshot) return;
    this.#snapshot = undefined;
    this.parent?.forget();
  }
}

export const isEmpty = (record: object): boolean => {
  for (const _ in record) return false;
  return true;
};

const unshow = (live: Live): void => live.unshow();

export const eachKid = (
  { children }: Live,
  run: (kid: Live) => void,
  where?: (slot: string) => boolean,
): void => {
  for (const slot in children) {
    if (where && !where(slot)) continue;
    const held = children[slot]!;
    if (Array.isArray(held)) for (const kid of held) run(kid);
    else run(held as Live);
  }
};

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
  live.children = childrenOf(tree, live, instance);
  return live;
};

export const childrenOf = (
  tree: Tree,
  parent: Live,
  instance: Instance,
  reuse?: (child: Instance, definition: ActorDefinition) => Live | undefined,
): Children => {
  if (isEmpty(instance.children)) return NO_CHILDREN;
  const slots = parent.definition.children[instance.state._tag] ?? {};
  const children: Record<string, Live | ReadonlyArray<Live>> = {};
  for (const slot in instance.children) {
    const held = instance.children[slot]!;
    const definition = Object.hasOwn(slots, slot)
      ? slots[slot]!.definition
      : undefined;
    if (!definition)
      throw new TypeError(
        `[@kestack/kabuki] ${instance.path} holds a Child "${slot}" that ${instance.state._tag} does not Invoke`,
      );
    const one = (child: Instance) =>
      reuse?.(child, definition) ??
      build(tree, definition, child, parent, slot);
    children[slot] = isMany(held) ? held.map(one) : one(held);
  }
  return children;
};
