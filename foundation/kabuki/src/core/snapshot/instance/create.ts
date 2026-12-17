import type {
  ActorDefinition,
  AnyHeld,
  SlotDefinition,
} from '../../actor/index.ts';
import { heldFrom } from './data.ts';
import type { Instance } from './instance.ts';
import { childPath } from './path/index.ts';
import type { Path } from './path/index.ts';

type Given = { readonly input?: unknown; readonly props?: unknown };

const SINGLE = { _tag: 'Single' } as const;

export const create = (
  definition: ActorDefinition,
  path: Path,
  { input, props }: Given,
  key?: string,
): Instance => {
  definition.check.input(input, `the Input of ${path}`);
  definition.check.props(props, `the Props of ${path}`);
  const init = definition.init(input);
  const model = init.model ?? {};
  const state = init.state ?? SINGLE;
  definition.check.model(model, `the Model init gave ${path}`);
  definition.check.state(state, `the State init gave ${path}`);
  const held = heldFrom(definition, { model, state, props }, undefined);
  const children: Record<string, Instance | ReadonlyArray<Instance>> = {};
  for (const [slot, child] of Object.entries(
    definition.children[state._tag] ?? {},
  )) {
    const made = keysOf(slot, child.keys(held)).map((key) =>
      createChild(definition, path, state._tag, slot, child, held, key),
    );
    if (child.kind === 'each') children[slot] = made;
    else if (made[0]) children[slot] = made[0];
  }
  return {
    _tag: state._tag,
    path,
    ...(key === undefined ? {} : { key }),
    actor: definition.name,
    model,
    state,
    ...(props === undefined ? {} : { props }),
    children,
  };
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
  const seen = new Set<string>();
  for (const key of keys) {
    if (seen.has(key)) throw invokedTwice(slot, key);
    seen.add(key);
  }
  return keys;
};
