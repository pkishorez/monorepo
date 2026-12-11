import type { ActorDefinition } from '../actor/index.ts';
import { Equal } from 'effect';
import { childAddress, counterOf, keyOf } from './instance/address/index.ts';
import type { Address } from './instance/address/index.ts';
import { heldOf, isMany } from './instance/index.ts';
import type { Instance } from './instance/index.ts';

type Counters = Record<string, number>;
type Given = { readonly input?: unknown; readonly props?: unknown };

const SINGLE = { _tag: 'Single' } as const;

export const create = (
  definition: ActorDefinition,
  address: Address,
  { input, props }: Given,
  key?: string,
): Instance => {
  definition.check.input(input, `the Input of ${address}`);
  definition.check.props(props, `the Props of ${address}`);
  const init = definition.init(input);
  const model = init.model ?? {};
  const state = init.state ?? SINGLE;
  definition.check.model(model, `the Model init gave ${address}`);
  definition.check.state(state, `the State init gave ${address}`);
  return enter(definition, {
    _tag: state._tag,
    address,
    ...(key === undefined ? {} : { key }),
    actor: definition.name,
    model,
    state,
    ...(props === undefined ? {} : { props }),
    children: {},
    invoked: {},
  });
};

export const enter = (
  definition: ActorDefinition,
  instance: Instance,
): Instance => {
  const children: Record<string, Instance | ReadonlyArray<Instance>> = {};
  for (const slot of Object.keys(
    definition.children[instance.state._tag] ?? {},
  )) {
    const kept = definition.lasting.includes(slot)
      ? instance.children[slot]
      : undefined;
    if (kept) children[slot] = kept;
  }
  return follow(definition, { ...instance, children });
};

export const follow = (
  definition: ActorDefinition,
  instance: Instance,
): Instance => {
  const slots = Object.entries(definition.children[instance.state._tag] ?? {});
  if (slots.length === 0) return instance;
  const now = heldOf(definition, instance);
  let invoked: Counters | undefined;
  let children: Record<string, Instance | ReadonlyArray<Instance>> | undefined;
  for (const [
    slot,
    { definition: child, kind, keyed, keys, input, props },
  ] of slots) {
    const many = kind === 'each';
    const held = instance.children[slot];
    const before = (
      held === undefined ? [] : isMany(held) ? held : [held]
    ) as ReadonlyArray<Instance>;
    const byKey = new Map(
      before.map((kept) => [keyOf(kept.address) ?? '', kept]),
    );
    const wanted = keysOf(slot, keys(now));
    let changed =
      wanted.length !== before.length || (many && held === undefined);
    const after = wanted.map((key, index) => {
      const kept = byKey.get(key);
      if (kept) {
        const next = handedProps(child, kept, props(now, key));
        if (before[index] !== next) changed = true;
        return next;
      }
      changed = true;
      invoked ??= { ...instance.invoked };
      const state = definition.lasting.includes(slot)
        ? undefined
        : instance.state._tag;
      const at = many || keyed ? key : undefined;
      const counter = counterOf(slot, at);
      const n = (invoked[counter] ?? 0) + 1;
      invoked[counter] = n;
      return create(
        child,
        childAddress(instance.address, state, slot, at, n),
        { input: input(now, key), props: props(now, key) },
        at,
      );
    });
    if (!changed) continue;
    children ??= { ...instance.children };
    if (many) children[slot] = after;
    else if (after[0]) children[slot] = after[0];
    else delete children[slot];
  }
  return children
    ? { ...instance, children, invoked: invoked ?? instance.invoked }
    : instance;
};

const handedProps = (
  definition: ActorDefinition,
  child: Instance,
  props: unknown,
): Instance => {
  if (Equal.equals(child.props, props)) return child;
  definition.check.props(props, `the Props of ${child.address}`);
  const { props: _, ...rest } = child;
  return follow(definition, props === undefined ? rest : { ...rest, props });
};

const keysOf = (
  slot: string,
  keys: ReadonlyArray<string>,
): ReadonlyArray<string> => {
  const seen = new Set<string>();
  for (const key of keys) {
    if (seen.has(key))
      throw new Error(
        `[@kestack/kabuki] ${slot}: key "${key}" is Invoked twice`,
      );
    seen.add(key);
  }
  return keys;
};
