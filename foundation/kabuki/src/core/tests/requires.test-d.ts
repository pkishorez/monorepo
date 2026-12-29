import { Context, Effect, Layer, Schema } from 'effect';
import { expectTypeOf } from 'vitest';
import { Actor, Runtime } from '../public.ts';
import type { Needs } from '../runtime/index.ts';

class SA extends Context.Service<SA, { readonly a: Effect.Effect<void> }>()(
  'SA',
) {}
class SB extends Context.Service<SB, { readonly b: Effect.Effect<void> }>()(
  'SB',
) {}
class SC extends Context.Service<SC, { readonly c: Effect.Effect<void> }>()(
  'SC',
) {}
class SD extends Context.Service<SD, { readonly d: Effect.Effect<void> }>()(
  'SD',
) {}

const sb = Layer.succeed(SB, { b: Effect.void });
const sd = Layer.succeed(SD, { d: Effect.void });

const uses = <S extends Context.Key<any, any>>(service: S) => ({
  workers: { work: { run: () => Effect.flatMap(service, () => Effect.never) } },
});

const B = Actor.define('B', { requires: [SB] }).build(uses(SB));
const D = Actor.define('D', { requires: [SD] }).build(uses(SD));

const St = Schema.TaggedUnion({ On: {}, Off: {} });

export const everyNeedReachesTheRoot = () => {
  const C = Actor.define('C', { requires: [SC] }).build({
    ...uses(SC),
    children: { d: Actor.child(D) },
  });
  const A = Actor.define('A', { requires: [SA] }).build({
    ...uses(SA),
    children: { b: Actor.child(B), c: Actor.child(C) },
  });
  expectTypeOf<Needs<typeof C>>().toEqualTypeOf<SC | SD>();
  expectTypeOf<Needs<typeof A>>().toEqualTypeOf<SA | SB | SC | SD>();
};

export const providedAtItsParent = () => {
  const C = Actor.define('C', { requires: [SC] }).build({
    ...uses(SC),
    children: { d: Actor.child(D) },
    provides: { capabilities: [SD], layer: () => sd },
  });
  const A = Actor.define('A', { requires: [SA] }).build({
    ...uses(SA),
    children: { b: Actor.child(B), c: Actor.child(C) },
  });
  expectTypeOf<Needs<typeof C>>().toEqualTypeOf<SC>();
  expectTypeOf<Needs<typeof A>>().toEqualTypeOf<SA | SB | SC>();
};

export const providedAtItsGrandparent = () => {
  const C = Actor.define('C', { requires: [SC] }).build({
    ...uses(SC),
    children: { d: Actor.child(D) },
  });
  const A = Actor.define('A', { requires: [SA] }).build({
    ...uses(SA),
    children: { b: Actor.child(B), c: Actor.child(C) },
    provides: { capabilities: [SD], layer: () => sd },
  });
  expectTypeOf<Needs<typeof A>>().toEqualTypeOf<SA | SB | SC>();
};

export const providedInOneState = () => {
  const InOn = Actor.define('A', { state: St }).build({
    init: () => ({ state: { _tag: 'On' } }),
    states: {
      On: {
        children: { b: Actor.child(B) },
        provides: { capabilities: [SB], layer: () => sb },
      },
    },
  });
  const AtTop = Actor.define('A', { state: St }).build({
    init: () => ({ state: { _tag: 'On' } }),
    children: { b: Actor.child(B) },
    states: { On: { provides: { capabilities: [SB], layer: () => sb } } },
  });
  expectTypeOf<Needs<typeof InOn>>().toEqualTypeOf<never>();
  expectTypeOf<Needs<typeof AtTop>>().toEqualTypeOf<SB>();
};

export const providedInAnotherState = () => {
  const A = Actor.define('A', { state: St }).build({
    init: () => ({ state: { _tag: 'On' } }),
    states: {
      On: { provides: { capabilities: [SB], layer: () => sb } },
      Off: { children: { b: Actor.child(B) } },
    },
  });
  expectTypeOf<Needs<typeof A>>().toEqualTypeOf<SB>();
};

export const providesPointDown = () => {
  const Wrong = Actor.define('A', {}).build({
    provides: { capabilities: [SD], layer: () => sd },
    workers: {
      // @ts-expect-error SD is not in A's requires
      work: { run: () => Effect.flatMap(SD, () => Effect.never) },
    },
  });
  const Right = Actor.define('A', { requires: [SD] }).build({
    provides: { capabilities: [SD], layer: () => sd },
    ...uses(SD),
  });
  expectTypeOf<Needs<typeof Right>>().toEqualTypeOf<SD>();
  return Wrong;
};

export const aProvideHasNeedsToo = () => {
  const fromSA = Layer.effect(
    SD,
    Effect.map(SA, () => ({ d: Effect.void })),
  );
  const Wrong = Actor.define('A', {}).build({
    provides: {
      capabilities: [SD],
      // @ts-expect-error building SD needs SA, which A does not require
      layer: () => fromSA,
    },
  });
  const Right = Actor.define('A', { requires: [SA] }).build({
    provides: { capabilities: [SD], layer: () => fromSA },
    children: { d: Actor.child(D) },
  });
  expectTypeOf<Needs<typeof Right>>().toEqualTypeOf<SA>();
  return Wrong;
};

export const theRootNeedsTheRest = () => {
  const C = Actor.define('C', { requires: [SC] }).build({
    ...uses(SC),
    children: { d: Actor.child(D) },
  });
  const A = Actor.define('A', { requires: [SA] }).build({
    ...uses(SA),
    children: { b: Actor.child(B), c: Actor.child(C) },
  });
  // @ts-expect-error SD is still needed by D, and nothing gives it
  const short: Effect.Effect<unknown, never, never> = Runtime.scoped(A).pipe(
    Effect.provide(
      Layer.mergeAll(
        Layer.succeed(SA, { a: Effect.void }),
        sb,
        Layer.succeed(SC, { c: Effect.void }),
      ),
    ),
    Effect.scoped,
  );
  return short;
};
