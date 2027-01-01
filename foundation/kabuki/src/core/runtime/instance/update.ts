import { Array as Arr } from 'effect';
import type { Tagged } from '../../actor/index.ts';
import {
  changesOf,
  encodedOf,
  instanceFrom,
  isMany,
} from '../../snapshot/index.ts';
import type { Change, Instance, Path, Snapshot } from '../../snapshot/index.ts';
import type { DataSetEntry, From, MessageEntry } from '../../snapshot/index.ts';
import { commit, plan } from './children.ts';
import type { Plan } from './children.ts';
import { listOf } from './instance.ts';
import type { Live } from './instance.ts';

/** What came of one entry played on an Instance. */
export interface Played {
  /** `handled` by a rule, or a value kept; `ignored` with no rule for it, or a value already kept; `dropped` with its Instance gone. */
  readonly outcome: 'handled' | 'ignored' | 'dropped';
  /** The Commands its Update asked for, as data. */
  readonly commands: ReadonlyArray<unknown>;
  /** What its Update Emitted, as it gave it. */
  readonly emits: ReadonlyArray<Tagged>;
  /** What the Emits became: Messages for the parent, from the Child. */
  readonly emitted: ReadonlyArray<Emitted>;
}

/** One Emit, turned by the parent's slot into the parent's Message. */
export interface Emitted {
  readonly to: Path;
  readonly message: Tagged;
  readonly from: Extract<From, { readonly kind: 'emit' }>;
}

/** One Command an Update asked for, as data: nothing runs it. */
export interface Asked {
  readonly name: string;
  readonly args: unknown;
}

/** What a Message would do to an Instance, if it were Sent now. */
export type Tried<Model = unknown> =
  | { readonly _tag: 'InstanceNotFound' }
  | { readonly _tag: 'Refused'; readonly reason: string }
  | {
      readonly _tag: 'Unhandled';
      readonly state: string;
      readonly handledIn: ReadonlyArray<string>;
    }
  | { readonly _tag: 'NoChange' }
  | {
      readonly _tag: 'Changes';
      readonly snapshot: Snapshot;
      readonly model: Partial<Model>;
      /** What changes at each Path, as `Snapshot.changes` says. */
      readonly changes: ReadonlyArray<Change>;
      readonly commands: ReadonlyArray<Asked>;
      readonly emits: ReadonlyArray<Tagged>;
    };

const NOTHING = { commands: [], emits: [], emitted: [] } as const;

const dropped: Played = { outcome: 'dropped', ...NOTHING };
const ignored: Played = { outcome: 'ignored', ...NOTHING };

type Next = {
  readonly model?: unknown;
  readonly state?: Tagged;
  readonly command?: unknown;
  readonly emit?: Tagged | ReadonlyArray<Tagged>;
};

interface Prepared {
  readonly model: unknown;
  readonly plan: Plan | undefined;
  readonly commands: ReadonlyArray<unknown>;
  readonly emits: ReadonlyArray<Tagged>;
}

const ruleOf = (live: Live, tag: string) =>
  (live.definition.update[live.state._tag]?.[tag] ??
    live.definition.update['*']?.[tag]) as
    | ((message: unknown, scope: unknown) => Next)
    | undefined;

const prepare = (
  live: Live,
  message: Tagged,
  at: number,
): Prepared | 'ignored' => {
  const { definition } = live;
  const rule = ruleOf(live, message._tag);
  if (!rule) return 'ignored';
  const from = live.state._tag;
  const given = rule(message, { ...live.held, at });

  const by = () =>
    `the Update for ${JSON.stringify(message._tag)} in ${from} gave ${live.path}`;
  const model = merged(live.model, given.model);
  if (model !== live.model)
    definition.check.model(model, () => `the Model ${by()}`, live.model);
  if (given.state !== undefined && given.state !== live.state)
    definition.check.state(given.state, () => `the State ${by()}`);
  const emits = given.emit === undefined ? [] : Arr.ensure(given.emit);
  for (const event of emits)
    definition.check.emits(
      event,
      () =>
        `what the Update for ${JSON.stringify(message._tag)} Emitted from ${live.path}`,
    );

  const state = given.state ?? live.state;
  const changed = model !== live.model || state !== live.state;
  return {
    model,
    plan: changed
      ? plan(
          live,
          { model, state, props: live.props, kept: live.kept },
          state._tag !== from,
        )
      : undefined,
    commands: given.command === undefined ? [] : Arr.ensure(given.command),
    emits,
  };
};

export const receive = (live: Live, entry: MessageEntry): Played => {
  if (live.stopped) return dropped;
  const prepared = prepare(live, entry.message, entry.at);
  if (prepared === 'ignored') return ignored;
  return committed(prepared.plan, {
    outcome: 'handled',
    commands: prepared.commands,
    emits: prepared.emits,
    emitted: emittedOf(live, prepared.emits),
  });
};

export const keep = (live: Live, entry: DataSetEntry): Played => {
  if (live.stopped) return dropped;
  const { definition } = live;
  const { name, key, value } = entry.data;
  const read = Object.hasOwn(definition.data, name)
    ? definition.data[name]
    : undefined;
  if (!read)
    throw new TypeError(
      `[@kestack/kabuki] ${definition.name}: it declares no data "${name}"`,
    );
  if (typeof key !== 'string')
    throw new TypeError(
      `[@kestack/kabuki] ${definition.name}: data "${name}" was set for the key ${String(key)}, not a string`,
    );
  read.check(value, `the value data "${name}" was set to`);
  const kept = live.kept?.[name];
  if (
    kept !== undefined &&
    kept.key === key &&
    (Object.is(kept.value, value) ||
      encodedOf(read, kept.value, name) === encodedOf(read, value, name))
  )
    return ignored;
  return committed(
    plan(
      live,
      {
        model: live.model,
        state: live.state,
        props: live.props,
        kept: { ...live.kept, [name]: { key, value } },
      },
      false,
    ),
    { outcome: 'handled', ...NOTHING },
  );
};

/** What an Instance is to hold in place of what it holds: each part left out stays. */
export interface Put {
  readonly model?: object | undefined;
  readonly state?: Tagged | undefined;
  readonly props?: unknown;
  /** The same for its Children, by their slots. */
  readonly children?: { readonly [slot: string]: Put | undefined } | undefined;
}

export const put = (live: Live, given: Put): void => {
  const { definition } = live;
  const model = merged(live.model, given.model);
  const state = given.state ?? live.state;
  const props = merged(live.props, given.props);
  definition.check.model(model, () => `the Model put at ${live.path}`);
  definition.check.state(state, () => `the State put at ${live.path}`);
  definition.check.props(props, () => `the Props put at ${live.path}`);
  const isElsewhere = state._tag !== live.state._tag;
  commit(plan(live, { model, state, props, kept: live.kept }, isElsewhere));
  for (const [slot, below] of Object.entries(given.children ?? {})) {
    const [child] = listOf(live.children[slot]);
    if (child === undefined)
      throw new TypeError(
        `[@kestack/kabuki] ${live.path} has no Child ${slot} in ${state._tag}`,
      );
    put(child, below ?? {});
  }
};

export class Committed {
  readonly played: Played;
  readonly cause: unknown;
  constructor(played: Played, cause: unknown) {
    this.played = played;
    this.cause = cause;
  }
}

const committed = (written: Plan | undefined, played: Played): Played => {
  if (!written) return played;
  try {
    commit(written);
  } catch (cause) {
    throw new Committed(played, cause);
  }
  return played;
};

export const attempt = (live: Live, message: Tagged): Tried => {
  if (live.stopped || live.tree.gone()) return { _tag: 'InstanceNotFound' };
  try {
    live.check(message);
  } catch (error) {
    return { _tag: 'Refused', reason: reasonOf(error) };
  }
  const state = live.state._tag;
  const { definition } = live;
  if (!ruleOf(live, message._tag))
    return {
      _tag: 'Unhandled',
      state,
      handledIn: definition.states.filter(
        (tag) => definition.update[tag]?.[message._tag],
      ),
    };
  const at = live.tree.now();
  let prepared: Prepared;
  try {
    prepared = prepare(live, message, at) as Prepared;
  } catch (error) {
    return { _tag: 'Refused', reason: reasonOf(error) };
  }
  const { commands, emits } = prepared;
  if (!prepared.plan && commands.length === 0 && emits.length === 0)
    return { _tag: 'NoChange' };
  let top = live;
  while (top.parent) top = top.parent;
  const before = top.snapshot();
  const root = prepared.plan ? splice(live, afterOf(prepared.plan)) : before;
  return {
    _tag: 'Changes',
    snapshot: { root, at },
    model: changedFields(live.model, prepared.model),
    changes: changesOf(top.definition, before, root),
    commands: commands.map((command) => {
      const { name, args } = command as Asked;
      return { name, args };
    }),
    emits,
  };
};

const afterOf = ({ live, next, slots }: Plan): Instance => {
  const children: Record<string, Instance | ReadonlyArray<Instance>> = {};
  for (const planned of slots) {
    const { slot } = planned;
    if (planned.stays) {
      const shown = live.snapshot().children;
      if (Object.hasOwn(shown, slot))
        children[slot] = withHanded(shown[slot]!, planned.handed);
      continue;
    }
    const shown = planned.items.map((item) =>
      'made' in item
        ? item.made
        : item.handed
          ? afterOf(item.handed)
          : item.kept.snapshot(),
    );
    if (planned.many) children[slot] = shown;
    else if (shown[0]) children[slot] = shown[0];
  }
  return instanceFrom(
    live.definition,
    live.path,
    live.key,
    next,
    children,
    next.kept,
  );
};

const withHanded = (
  shown: Instance | ReadonlyArray<Instance>,
  handed: ReadonlyArray<Plan>,
): Instance | ReadonlyArray<Instance> => {
  if (handed.length === 0) return shown;
  const after = new Map(
    handed.map((each) => [each.live.path, afterOf(each)] as const),
  );
  const one = (instance: Instance) => after.get(instance.path) ?? instance;
  return isMany(shown) ? shown.map(one) : one(shown);
};

const splice = (live: Live, instance: Instance): Instance => {
  let child = live;
  let after = instance;
  while (child.parent) {
    const parent = child.parent.snapshot();
    const held = parent.children[child.slot]!;
    after = {
      ...parent,
      children: {
        ...parent.children,
        [child.slot]: Array.isArray(held)
          ? (held as ReadonlyArray<Instance>).map((one) =>
              one.path === after.path ? after : one,
            )
          : after,
      },
    };
    child = child.parent;
  }
  return after;
};

const emittedOf = (
  live: Live,
  emits: ReadonlyArray<Tagged>,
): ReadonlyArray<Emitted> => {
  const parent = live.parent;
  if (!parent || emits.length === 0) return [];
  const slot = parent.definition.children[parent.state._tag]?.[live.slot];
  const key = live.key ?? '';
  return emits.flatMap((event) => {
    const turn = slot?.emits[event._tag];
    return turn
      ? [
          {
            to: parent.path,
            message: turn(event, key),
            from: {
              kind: 'emit' as const,
              instance: live.path,
              name: event._tag,
            },
          },
        ]
      : [];
  });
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

const reasonOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const changedFields = (before: unknown, after: unknown): object => {
  const own = before as Readonly<Record<string, unknown>>;
  const next = after as Readonly<Record<string, unknown>>;
  return Object.fromEntries(
    Object.entries(next).filter(
      ([field, value]) => !Object.is(own[field], value),
    ),
  );
};
