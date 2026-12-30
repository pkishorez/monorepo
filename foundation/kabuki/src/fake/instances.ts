import type { ActorDefinition, AnyActor, Instance } from '../core/index.ts';
import type { Runtime } from '../core/index.ts';

const ORIGIN = Symbol.for('@kestack/kabuki/origin');

export const originOf = (definition: ActorDefinition): ActorDefinition =>
  (definition as { readonly [ORIGIN]?: ActorDefinition })[ORIGIN] ?? definition;

export interface Held {
  readonly instance: Instance;
  readonly definition: ActorDefinition;
}

const below = ({ instance, definition }: Held): ReadonlyArray<Held> => {
  const slots = definition.children[instance._tag] ?? {};
  return Object.entries(instance.children).flatMap(([slot, held]) => {
    const child = Object.hasOwn(slots, slot)
      ? slots[slot]!.definition
      : undefined;
    return child === undefined
      ? []
      : (Array.isArray(held) ? held : [held]).map((one) => ({
          instance: one as Instance,
          definition: child,
        }));
  });
};

export const instancesIn = (runtime: Runtime<any>): ReadonlyArray<Held> => {
  const all: Array<Held> = [
    {
      instance: runtime.snapshot.root,
      definition: (runtime.actor as AnyActor).definition,
    },
  ];
  for (const one of all) all.push(...below(one));
  return all;
};

export const isOf = ({ definition }: Held, actor: AnyActor): boolean =>
  originOf(definition) === actor.definition;
