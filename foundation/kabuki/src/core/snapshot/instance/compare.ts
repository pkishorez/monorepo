import { Equal } from 'effect';
import type { ActorDefinition, DataEntry, Tagged } from '../../actor/index.ts';
import type { Path } from './path/index.ts';
import { heldOf } from './data.ts';
import type { Instance } from './instance.ts';
import { isMany } from './walk.ts';
import { workersOf } from './wanted.ts';
import type { WantedWorker } from './wanted.ts';

/** A value before and after. */
export interface BeforeAfter<T = unknown> {
  readonly before: T;
  readonly after: T;
}

type Entry = DataEntry<unknown, unknown>;

/** An Instance as a Change shows it whole: its data, and the Workers that data asks for. */
export interface Whole {
  readonly path: Path;
  /** Its Actor's name. */
  readonly actor: string;
  /** Its key, if it is held under one. */
  readonly key?: string;
  readonly state: Tagged;
  readonly model: unknown;
  readonly props?: unknown;
  /** Each data entry, as it reads it. */
  readonly data: Readonly<Record<string, Entry>>;
  readonly workers: ReadonlyArray<WantedWorker>;
}

/**
 * What changed at one Path between two Snapshots.
 *
 * Plain data: every value as the Snapshots hold it.
 */
export type Change =
  | ({ readonly _tag: 'Added' } & Whole)
  | ({ readonly _tag: 'Removed' } & Whole)
  | {
      readonly _tag: 'Changed';
      readonly path: Path;
      readonly actor: string;
      readonly key?: string;
      /** Its State, when it differs; `transition` when its tag does. */
      readonly state?: BeforeAfter<Tagged> & { readonly transition: boolean };
      /** Each Model field that differs. */
      readonly model: Readonly<Record<string, BeforeAfter>>;
      /** Each Props field that differs. */
      readonly props: Readonly<Record<string, BeforeAfter>>;
      /** Each data entry whose status or value differs, as it reads it. */
      readonly data: Readonly<Record<string, BeforeAfter<Entry>>>;
      readonly workers: {
        readonly started: ReadonlyArray<WantedWorker>;
        readonly stopped: ReadonlyArray<WantedWorker>;
      };
    };

export const changesOf = (
  root: ActorDefinition,
  before: Instance,
  after: Instance,
): ReadonlyArray<Change> => {
  const out: Array<Change> = [];
  compare(root, before, after, out);
  return out;
};

const compare = (
  definition: ActorDefinition,
  before: Instance,
  after: Instance,
  out: Array<Change>,
): void => {
  if (before === after) return;

  const changed = dataOf(definition, before, after);
  if (changed) out.push(changed);

  if (before.children === after.children) return;
  for (const [slot, held] of Object.entries(before.children)) {
    const now = after.children[slot];
    if (now === held || samePaths(listOf(held), listOf(now))) continue;
    const kept = paths(now);
    for (const child of listOf(held))
      if (!kept.has(child.path))
        whole('Removed', childOf(definition, before, slot), child, out);
  }
  for (const [slot, held] of Object.entries(after.children)) {
    const was = before.children[slot];
    if (was === held) continue;
    const child = childOf(definition, after, slot);
    const list = listOf(was);
    if (samePaths(list, listOf(held))) {
      listOf(held).forEach((one, at) => compare(child, list[at]!, one, out));
      continue;
    }
    const earlier = new Map(list.map((instance) => [instance.path, instance]));
    for (const instance of listOf(held)) {
      const match = earlier.get(instance.path);
      if (match) compare(child, match, instance, out);
      else whole('Added', child, instance, out);
    }
  }
};

const dataOf = (
  definition: ActorDefinition,
  before: Instance,
  after: Instance,
): Change | undefined => {
  if (
    before.state === after.state &&
    before.model === after.model &&
    before.props === after.props &&
    before.data === after.data
  )
    return undefined;
  const state = Equal.equals(before.state, after.state)
    ? undefined
    : {
        before: before.state,
        after: after.state,
        transition: before.state._tag !== after.state._tag,
      };
  const model = fieldsOf(before.model, after.model, Object.is);
  const props = fieldsOf(before.props, after.props, Equal.equals);
  const data = fieldsOf(
    heldOf(definition, before).data,
    heldOf(definition, after).data,
    (a, b) => {
      const was = a as Entry;
      const now = b as Entry;
      return was.status === now.status && Object.is(was.value, now.value);
    },
  ) as Readonly<Record<string, BeforeAfter<Entry>>>;
  const was = workersOf(definition, before);
  const now = workersOf(definition, after);
  const workers = { started: missing(now, was), stopped: missing(was, now) };
  if (
    !state &&
    Object.keys(model).length === 0 &&
    Object.keys(props).length === 0 &&
    Object.keys(data).length === 0 &&
    workers.started.length === 0 &&
    workers.stopped.length === 0
  )
    return undefined;
  return {
    _tag: 'Changed',
    ...placeOf(after),
    ...(state ? { state } : {}),
    model,
    props,
    data,
    workers,
  };
};

const whole = (
  _tag: 'Added' | 'Removed',
  definition: ActorDefinition,
  instance: Instance,
  out: Array<Change>,
): void => {
  const { state, model, props } = instance;
  out.push({
    _tag,
    ...placeOf(instance),
    state,
    model,
    ...(props === undefined ? {} : { props }),
    data: heldOf(definition, instance).data,
    workers: workersOf(definition, instance),
  });
  for (const [slot, held] of Object.entries(instance.children)) {
    const child = childOf(definition, instance, slot);
    for (const one of listOf(held)) whole(_tag, child, one, out);
  }
};

const placeOf = ({ path, actor, key }: Instance) => ({
  path,
  actor,
  ...(key === undefined ? {} : { key }),
});

const childOf = (
  definition: ActorDefinition,
  parent: Instance,
  slot: string,
): ActorDefinition => definition.children[parent.state._tag]![slot]!.definition;

const fieldsOf = (
  before: unknown,
  after: unknown,
  same: (a: unknown, b: unknown) => boolean,
): Readonly<Record<string, BeforeAfter>> => {
  if (before === after) return {};
  const was = (before ?? {}) as Readonly<Record<string, unknown>>;
  const now = (after ?? {}) as Readonly<Record<string, unknown>>;
  const fields: Record<string, BeforeAfter> = {};
  for (const field of new Set([...Object.keys(was), ...Object.keys(now)]))
    if (!same(was[field], now[field]))
      fields[field] = { before: was[field], after: now[field] };
  return fields;
};

const missing = (
  these: ReadonlyArray<WantedWorker>,
  those: ReadonlyArray<WantedWorker>,
): ReadonlyArray<WantedWorker> => {
  const keys = new Map<string, Set<string | undefined>>();
  for (const { name, key } of those) {
    const known = keys.get(name);
    if (known) known.add(key);
    else keys.set(name, new Set([key]));
  }
  return these.filter(({ name, key }) => !keys.get(name)?.has(key));
};

const samePaths = (
  was: ReadonlyArray<Instance>,
  now: ReadonlyArray<Instance>,
): boolean =>
  was.length === now.length &&
  was.every(({ path }, at) => path === now[at]!.path);

const listOf = (
  held: Instance | ReadonlyArray<Instance> | undefined,
): ReadonlyArray<Instance> =>
  held === undefined ? [] : isMany(held) ? held : [held];

const paths = (
  held: Instance | ReadonlyArray<Instance> | undefined,
): ReadonlySet<string> => new Set(listOf(held).map(({ path }) => path));
