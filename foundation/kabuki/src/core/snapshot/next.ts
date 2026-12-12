import { Array as Arr } from 'effect';
import type { ActorDefinition, Tagged } from '../actor/index.ts';
import { keyOf } from './instance/address/index.ts';
import type { Address } from './instance/address/index.ts';
import { encodedOf, heldOf, pathTo, replace } from './instance/index.ts';
import type { Instance, Snapshot, Step } from './instance/index.ts';
import type { DataSetEntry, Entry, From, MessageEntry } from './entry.ts';
import { enter, follow } from './invoke.ts';

export interface Played {
  readonly outcome: 'handled' | 'ignored' | 'dropped';
  readonly snapshot: Snapshot;
  readonly commands: ReadonlyArray<unknown>;
  readonly emits: ReadonlyArray<Tagged>;
  readonly emitted: ReadonlyArray<Emitted>;
}

export interface Emitted {
  readonly to: Address;
  readonly message: Tagged;
  readonly from: Extract<From, { readonly kind: 'emit' }>;
}

const nothing = (
  root: Instance,
  entry: Entry,
  outcome: 'ignored' | 'dropped',
): Played => ({
  outcome,
  snapshot: { root, at: entry.at },
  commands: [],
  emits: [],
  emitted: [],
});

export const next = (
  definition: ActorDefinition,
  snapshot: Snapshot,
  entry: Entry,
): Played =>
  'data' in entry
    ? bySet(definition, snapshot, entry)
    : byMessage(definition, snapshot, entry);

const byMessage = (
  definition: ActorDefinition,
  { root }: Snapshot,
  entry: MessageEntry,
): Played => {
  const { to, message, at } = entry;
  const path = pathTo(definition, root, to);
  if (!path) return nothing(root, entry, 'dropped');
  const { instance, definition: actor } = path.at(-1)!;
  const from = instance.state._tag;

  actor.check.message(message, `Message ${JSON.stringify(message._tag)}`);

  const rule = (actor.update[from]?.[message._tag] ??
    actor.update['*']?.[message._tag]) as
    | ((message: unknown, scope: unknown) => Next)
    | undefined;
  if (!rule) return nothing(root, entry, 'ignored');
  const given = rule(message, { ...heldOf(actor, instance), at });

  const by = `the Update for ${JSON.stringify(message._tag)} in ${from} gave ${to}`;
  const model = merged(instance.model, given.model);
  if (model !== instance.model) actor.check.model(model, `the Model ${by}`);
  if (given.state !== undefined && given.state !== instance.state)
    actor.check.state(given.state, `the State ${by}`);
  const emits = given.emit === undefined ? [] : Arr.ensure(given.emit);
  for (const event of emits)
    actor.check.emits(
      event,
      `what the Update for ${JSON.stringify(message._tag)} Emitted from ${to}`,
    );

  const state = given.state ?? instance.state;
  const changed = model !== instance.model || state !== instance.state;
  const applied = { ...instance, _tag: state._tag, model, state };
  const after = !changed
    ? instance
    : state._tag !== from
      ? enter(actor, applied)
      : follow(actor, applied);

  return {
    outcome: 'handled',
    snapshot: {
      root: after === instance ? root : replace(path, after),
      at,
    },
    commands: given.command === undefined ? [] : Arr.ensure(given.command),
    emits,
    emitted: emittedOf(path, emits),
  };
};

const bySet = (
  definition: ActorDefinition,
  { root }: Snapshot,
  entry: DataSetEntry,
): Played => {
  const { to } = entry;
  const { name, key, value } = entry.data;
  const path = pathTo(definition, root, to);
  if (!path) return nothing(root, entry, 'dropped');
  const { instance, definition: actor } = path.at(-1)!;
  const read = Object.hasOwn(actor.data, name) ? actor.data[name] : undefined;
  if (!read)
    throw new TypeError(
      `[@kestack/kabuki] ${actor.name}: it declares no data "${name}"`,
    );
  if (typeof key !== 'string')
    throw new TypeError(
      `[@kestack/kabuki] ${actor.name}: data "${name}" was set for the key ${String(key)}, not a string`,
    );
  read.check(value, `the value data "${name}" was set to`);
  const kept = instance.data?.[name];
  if (
    kept !== undefined &&
    kept.key === key &&
    (Object.is(kept.value, value) ||
      encodedOf(read, kept.value, name) === encodedOf(read, value, name))
  )
    return nothing(root, entry, 'ignored');
  const after = follow(actor, {
    ...instance,
    data: { ...instance.data, [name]: { key, value } },
  });
  return {
    outcome: 'handled',
    snapshot: { root: replace(path, after), at: entry.at },
    commands: [],
    emits: [],
    emitted: [],
  };
};

const merged = (model: unknown, fields: unknown): unknown => {
  if (fields === undefined || fields === model) return model;
  const own = model as Readonly<Record<string, unknown>>;
  const given = fields as Readonly<Record<string, unknown>>;
  return Object.keys(given).some(
    (field) => !Object.is(own[field], given[field]),
  )
    ? { ...own, ...given }
    : model;
};

const emittedOf = (
  path: ReadonlyArray<Step>,
  emits: ReadonlyArray<Tagged>,
): ReadonlyArray<Emitted> => {
  const child = path.at(-1)!;
  const parent = path.at(-2);
  if (!parent || emits.length === 0) return [];
  const slot =
    parent.definition.children[parent.instance.state._tag]?.[child.slot];
  const key = keyOf(child.instance.address) ?? '';
  return emits.flatMap((event) => {
    const turn = slot?.emits[event._tag];
    return turn
      ? [
          {
            to: parent.instance.address,
            message: turn(event, key),
            from: {
              kind: 'emit' as const,
              instance: child.instance.address,
              name: event._tag,
            },
          },
        ]
      : [];
  });
};

type Next = {
  readonly model?: unknown;
  readonly state?: Tagged;
  readonly command?: unknown;
  readonly emit?: Tagged | ReadonlyArray<Tagged>;
};
