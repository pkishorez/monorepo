import type {
  ActorDefinition,
  AnyHeld,
  Own,
  SlotDefinition,
} from '../../actor/index.ts';
import { heldFor } from '../../actor/index.ts';
import { heldFrom } from './data.ts';
import type { Instance } from './instance.ts';
import { childPath } from './path/index.ts';
import type { Path } from './path/index.ts';

type Given = { readonly input?: unknown; readonly props?: unknown };

type Writable<T> = { -readonly [K in keyof T]: T[K] };

const NO_CHILDREN = Object.freeze({});

const SINGLE = { _tag: 'Single' } as const;

export const create = (
  definition: ActorDefinition,
  path: Path,
  { input, props }: Given,
  key?: string,
): Instance => {
  definition.check.input(input, () => `the Input of ${path}`);
  definition.check.props(props, () => `the Props of ${path}`);
  const init = definition.init(input);
  const model = init.model ?? {};
  const state = init.state ?? SINGLE;
  definition.check.model(model, () => `the Model init gave ${path}`);
  definition.check.state(state, () => `the State init gave ${path}`);
  const held = heldFrom(definition, { model, state, props }, undefined);
  const slots = definition.children[state._tag];
  let children: Record<string, Instance | ReadonlyArray<Instance>> | undefined;
  for (const slot in slots) {
    const child = slots[slot]!;
    children ??= {};
    const listed = child.lists(held);
    const made = keysOf(slot, listed.keys).map((key, at) =>
      createChild(
        definition,
        path,
        state._tag,
        slot,
        child,
        heldFor(held, listed, at),
        key,
      ),
    );
    if (child.kind === 'each') children[slot] = made;
    else if (made[0]) children[slot] = made[0];
  }
  return instanceFrom(
    definition,
    path,
    key,
    { model, state, props },
    children ?? NO_CHILDREN,
  );
};

export const instanceFrom = (
  definition: ActorDefinition,
  path: Path,
  key: string | undefined,
  { model, state, props }: Own,
  children: Instance['children'],
  data?: Instance['data'],
): Instance => {
  const instance: Writable<Instance> = {
    _tag: state._tag,
    path,
    actor: definition.name,
    model,
    state,
    children,
  };
  if (key !== undefined) instance.key = key;
  if (props !== undefined) instance.props = props;
  if (data !== undefined) instance.data = data;
  return instance;
};

export const createChild = (
  parent: ActorDefinition,
  path: string,
  state: string,
  slot: string,
  child: SlotDefinition,
  held: AnyHeld,
  key: string,
): Instance => {
  const at = child.kind === 'each' || child.keyed ? key : undefined;
  return create(
    child.definition,
    childPath(
      path,
      parent.lasting.includes(slot) ? undefined : state,
      slot,
      at,
    ),
    { input: child.input(held, key), props: child.props(held, key) },
    at,
  );
};

export const invokedTwice = (slot: string, key: string): Error =>
  new Error(`[@kestack/kabuki] ${slot}: key "${key}" is Invoked twice`);

const keysOf = (
  slot: string,
  keys: ReadonlyArray<string>,
): ReadonlyArray<string> => {
  if (keys.length < 2) return keys;
  const seen = new Set<string>();
  for (const key of keys) {
    if (seen.has(key)) throw invokedTwice(slot, key);
    seen.add(key);
  }
  return keys;
};
