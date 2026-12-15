import type { ActorDefinition } from '../../actor/index.ts';
import { parse, slotIn, within } from './path/index.ts';
import type { Segment } from './path/index.ts';
import type { Instance } from './instance.ts';

/** Tells the list of an `each` Child from one Instance in an Instance's Children. */
export const isMany = (
  held: Instance | ReadonlyArray<Instance>,
): held is ReadonlyArray<Instance> => Array.isArray(held);

export interface Step {
  readonly instance: Instance;
  readonly definition: ActorDefinition;
  readonly slot: string;
}

export const pathTo = (
  root: ActorDefinition,
  top: Instance,
  path: string,
): ReadonlyArray<Step> | undefined => {
  if (!within(top.path, path)) return undefined;
  const steps: Array<Step> = [{ instance: top, definition: root, slot: '' }];
  for (let step = steps[0]!; step.instance.path.length < path.length;) {
    const found = childToward(step.instance, path);
    const definition =
      found &&
      step.definition.children[step.instance.state._tag]?.[found.slot]
        ?.definition;
    if (!definition) return undefined;
    step = { ...found, definition };
    steps.push(step);
  }
  return steps;
};

export const instanceAt = (
  top: Instance,
  path: string,
): Instance | undefined => {
  if (!within(top.path, path)) return undefined;
  let instance: Instance | undefined = top;
  while (instance && instance.path.length < path.length)
    instance = childToward(instance, path)?.instance;
  return instance;
};

export const actorFor = (
  root: ActorDefinition,
  path: string,
): ActorDefinition | undefined => {
  if (!within(root.name, path)) return undefined;
  const parsed = parse(path, root.name);
  if (!parsed) return undefined;
  let at: ActorDefinition | undefined = root;
  for (const segment of parsed.path) at = at && slotOf(at, segment)?.definition;
  return at;
};

export const slotOf = (definition: ActorDefinition, segment: Segment) => {
  const { state, slot } = segment;
  const top = definition.lasting.includes(slot);
  if (state === undefined)
    return top ? definition.children[definition.states[0]!]?.[slot] : undefined;
  return !top && definition.states.includes(state)
    ? definition.children[state]?.[slot]
    : undefined;
};

const childToward = (
  parent: Instance,
  path: string,
): Omit<Step, 'definition'> | undefined => {
  const at = parent.path.length + 1;
  const slash = path.indexOf('/', at);
  const end = slash < 0 ? path.length : slash;
  const slot = slotIn(path.slice(at, end));
  if (!Object.hasOwn(parent.children, slot)) return undefined;
  const held = parent.children[slot]!;
  const prefix = path.slice(0, end);
  if (isMany(held)) {
    const instance = indexOf(held).get(prefix);
    return instance === undefined ? undefined : { instance, slot };
  }
  return held.path === prefix ? { instance: held, slot } : undefined;
};

const indexes = new WeakMap<ReadonlyArray<Instance>, Map<string, Instance>>();

const indexOf = (list: ReadonlyArray<Instance>): Map<string, Instance> => {
  let index = indexes.get(list);
  if (!index) {
    index = new Map(list.map((instance) => [instance.path, instance]));
    indexes.set(list, index);
  }
  return index;
};
