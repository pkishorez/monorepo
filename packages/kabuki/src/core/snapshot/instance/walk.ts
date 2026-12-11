import type { ActorDefinition } from '../../actor/index.ts';
import { parse, within } from './address/index.ts';
import type { Segment } from './address/index.ts';
import type { Instance } from './instance.ts';

/** Tells the list of an `each` Child from one Instance in an Instance's Children. */
export const isMany = (
  held: Instance | ReadonlyArray<Instance>,
): held is ReadonlyArray<Instance> => Array.isArray(held);

export interface Step {
  readonly instance: Instance;
  readonly definition: ActorDefinition;
  readonly slot: string;
  readonly index?: number;
}

export const pathTo = (
  root: ActorDefinition,
  top: Instance,
  address: string,
): ReadonlyArray<Step> | undefined => {
  if (!within(top.address, address)) return undefined;
  const path: Array<Step> = [{ instance: top, definition: root, slot: '' }];
  for (let step = path[0]!; step.instance.address.length < address.length;) {
    const found = childToward(step.instance, address);
    const definition =
      found &&
      step.definition.children[step.instance.state._tag]?.[found.slot]
        ?.definition;
    if (!definition) return undefined;
    step = { ...found, definition };
    path.push(step);
  }
  return path;
};

export const replace = (path: ReadonlyArray<Step>, after: Instance): Instance =>
  path.slice(0, -1).reduceRight((child, { instance }, index) => {
    const { slot, index: at } = path[index + 1]!;
    const held = instance.children[slot]!;
    return {
      ...instance,
      children: {
        ...instance.children,
        [slot]: isMany(held) ? listWith(held, at!, child) : child,
      },
    };
  }, after);

export const instanceAt = (
  top: Instance,
  address: string,
): Instance | undefined => {
  if (!within(top.address, address)) return undefined;
  let instance: Instance | undefined = top;
  while (instance && instance.address.length < address.length)
    instance = childToward(instance, address)?.instance;
  return instance;
};

export const actorAt = (
  root: ActorDefinition,
  top: Instance,
  address: string,
): ActorDefinition | undefined =>
  pathTo(root, top, address)?.at(-1)?.definition;

export const actorFor = (
  root: ActorDefinition,
  address: string,
): ActorDefinition | undefined => {
  const parsed = parse(address);
  if (!parsed || parsed.root !== root.name) return undefined;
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
  address: string,
): Omit<Step, 'definition'> | undefined => {
  const at = parent.address.length + 1;
  const slash = address.indexOf('/', at);
  const end = slash < 0 ? address.length : slash;
  const segment = address.slice(at, end);
  const slot = slotIn(segment);
  if (!Object.hasOwn(parent.children, slot)) return undefined;
  const held = parent.children[slot]!;
  if (isMany(held)) {
    const index = indexOf(held).get(segment);
    return index === undefined
      ? undefined
      : { instance: held[index]!, slot, index };
  }
  return held.address.length === end && held.address.endsWith(segment)
    ? { instance: held, slot }
    : undefined;
};

const slotIn = (segment: string): string => {
  const start = segment.indexOf(':') + 1;
  const key = segment.indexOf('[', start);
  return segment.slice(start, key < 0 ? segment.indexOf('#', start) : key);
};

const indexes = new WeakMap<ReadonlyArray<Instance>, Map<string, number>>();

const indexOf = (list: ReadonlyArray<Instance>): Map<string, number> => {
  let index = indexes.get(list);
  if (!index) {
    index = new Map(
      list.map(({ address }, at) => [
        address.slice(address.lastIndexOf('/') + 1),
        at,
      ]),
    );
    indexes.set(list, index);
  }
  return index;
};

const listWith = (
  list: ReadonlyArray<Instance>,
  at: number,
  child: Instance,
): ReadonlyArray<Instance> => {
  const copy = list.slice();
  copy[at] = child;
  const index = indexes.get(list);
  if (index) indexes.set(copy, index);
  return copy;
};
