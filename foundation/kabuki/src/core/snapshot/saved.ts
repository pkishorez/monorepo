import type { ActorDefinition, Encoding } from '../actor/index.ts';
import { counterOf, segmentToward } from './instance/address/index.ts';
import { isMany, slotOf } from './instance/index.ts';
import type { Instance, Snapshot } from './instance/index.ts';

export const VERSION = 2;

/** A Snapshot as plain JSON, to keep and load again: every Instance as its Actor's Schemas encode it. */
export interface SavedSnapshot {
  /** The way it was saved: `VERSION` when it was saved by this code. */
  readonly version: number;
  readonly root: Instance;
  readonly at: number;
}

const saves = new WeakMap<ActorDefinition, WeakMap<Snapshot, SavedSnapshot>>();

export const save = (
  root: ActorDefinition,
  snapshot: Snapshot,
): SavedSnapshot => {
  let known = saves.get(root);
  if (!known) saves.set(root, (known = new WeakMap()));
  let saved = known.get(snapshot);
  if (!saved)
    known.set(
      snapshot,
      (saved = Object.freeze({
        version: VERSION,
        root: convert(root, snapshot.root, 'encode'),
        at: snapshot.at,
      })),
    );
  return saved;
};

export const load = (root: ActorDefinition, saved: SavedSnapshot): Snapshot => {
  if (!saved || typeof saved !== 'object' || !saved.root)
    throw new TypeError(
      '[@kestack/kabuki] the saved Snapshot is corrupt: it has no root',
    );
  if (saved.version !== VERSION)
    throw new TypeError(
      `[@kestack/kabuki] the saved Snapshot was saved ${saved.version === undefined ? 'before Instances kept data' : `as version ${saved.version}`}, and this code reads only version ${VERSION}: start it again from init`,
    );
  if (typeof saved.at !== 'number' || !Number.isFinite(saved.at))
    throw new TypeError(
      `[@kestack/kabuki] the saved Snapshot is corrupt: its Time is ${saved.at}`,
    );
  if (saved.root.address !== root.name)
    throw mismatch(root, `its root is ${saved.root.address}, not ${root.name}`);
  let decoded: Instance;
  let reason: string | undefined;
  try {
    decoded = convert(root, saved.root, 'decode');
    reason = fits(root, decoded);
  } catch (error) {
    throw mismatch(root, (error as Error).message);
  }
  if (reason !== undefined) throw mismatch(root, reason);
  return { root: decoded, at: saved.at };
};

const mismatch = (root: ActorDefinition, reason: string) =>
  new Error(
    `[@kestack/kabuki] the saved Snapshot no longer fits ${root.name}: ${reason}`,
  );

const convert = (
  definition: ActorDefinition,
  instance: Instance,
  way: keyof Encoding,
): Instance => {
  const { model, state, props } = definition.encoding;
  const child = (slot: string, held: Instance) => {
    const segment = segmentToward(instance.address, held.address);
    const wanted = segment && slotOf(definition, segment);
    if (!wanted || segment.slot !== slot)
      throw new Error(`${definition.name} has no Child "${slot}"`);
    return convert(wanted.definition, held, way);
  };
  const through = (what: string, run: () => unknown) => {
    try {
      return run();
    } catch (error) {
      throw new Error(
        `the ${what} of ${instance.address} does not match its Schema: ${(error as Error).message}`,
      );
    }
  };
  const kept = (data: NonNullable<Instance['data']>) =>
    Object.fromEntries(
      Object.entries(data).flatMap(([name, kept]) => {
        if (!kept) return [];
        const entry = Object.hasOwn(definition.data, name)
          ? definition.data[name]
          : undefined;
        if (!entry)
          throw new Error(`${definition.name} declares no data "${name}"`);
        const { key, value } = kept;
        return [
          [
            name,
            {
              key,
              value: through(`data "${name}"`, () =>
                entry.encoding[way](value),
              ),
            },
          ],
        ];
      }),
    );
  return {
    ...instance,
    state: through('State', () =>
      state[way](instance.state),
    ) as Instance['state'],
    model: through('Model', () => model[way](instance.model)),
    ...('props' in instance
      ? { props: through('Props', () => props[way](instance.props)) }
      : {}),
    ...(instance.data === undefined ? {} : { data: kept(instance.data) }),
    children: Object.fromEntries(
      Object.entries(instance.children).map(([slot, held]) => [
        slot,
        isMany(held) ? held.map((one) => child(slot, one)) : child(slot, held),
      ]),
    ),
  };
};

export const fits = (
  root: ActorDefinition,
  instance: Instance,
): string | undefined =>
  instance?.address !== root.name
    ? `its root is ${instance?.address}, not ${root.name}`
    : check(root, instance);

const check = (
  definition: ActorDefinition,
  instance: Instance,
): string | undefined => {
  const { address } = instance;
  if (instance.actor !== definition.name)
    return `${address} is a ${instance.actor}, not a ${definition.name}`;
  const tag = instance.state?._tag;
  if (!definition.states.includes(tag))
    return `${address} is in ${tag}, which ${definition.name} has no State for`;
  if (instance._tag !== tag)
    return `${address} says it is in ${instance._tag}, but its State is ${tag}`;
  try {
    definition.check.model(instance.model, `the Model of ${address}`);
    definition.check.state(instance.state, `the State of ${address}`);
    definition.check.props(instance.props, `the Props of ${address}`);
    for (const [name, kept] of Object.entries(instance.data ?? {})) {
      const entry = Object.hasOwn(definition.data, name)
        ? definition.data[name]
        : undefined;
      if (!entry)
        return `${address} keeps data "${name}", which ${definition.name} does not declare`;
      if (typeof kept?.key !== 'string')
        return `${address} keeps data "${name}" with no key`;
      entry.check(kept.value, `the value of data "${name}" at ${address}`);
    }
  } catch (error) {
    return (error as Error).message;
  }
  const slots = definition.children[tag] ?? {};
  for (const [slot, { kind }] of Object.entries(slots))
    if (kind !== 'while' && !(slot in instance.children))
      return `${address} is in ${tag}, which Invokes "${slot}", but holds no such Child`;
  for (const [slot, held] of Object.entries(instance.children)) {
    const wanted = slots[slot];
    if (!wanted)
      return `${address} has a Child "${slot}" that ${tag} does not Invoke`;
    const many = wanted.kind === 'each';
    if (isMany(held) !== many)
      return `${address}'s Child "${slot}" is ${many ? '' : 'not '}keyed`;
    const state = definition.lasting.includes(slot) ? undefined : tag;
    for (const child of isMany(held) ? held : [held]) {
      const segment = segmentToward(address, child.address);
      const own =
        segment !== undefined &&
        !child.address.slice(address.length + 1).includes('/');
      if (!own || segment.slot !== slot || segment.state !== state)
        return `${child.address} is not under ${address}'s "${slot}"`;
      if ((segment.key !== undefined) !== (many || wanted.keyed))
        return `${child.address} is ${many || wanted.keyed ? 'not ' : ''}held under a key`;
      if (child.key !== segment.key)
        return `${child.address} says its key is ${child.key}`;
      const counted = instance.invoked?.[counterOf(slot, segment.key)] ?? 0;
      if (!(segment.n <= counted))
        return `${address} has Invoked "${slot}" ${counted} times, but holds ${child.address}`;
      const reason = check(wanted.definition, child);
      if (reason !== undefined) return reason;
    }
  }
  return undefined;
};
