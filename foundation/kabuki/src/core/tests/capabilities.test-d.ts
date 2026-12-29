import { Effect, Layer, SubscriptionRef } from 'effect';
import { expectTypeOf } from 'vitest';
import { Actor, Runtime } from '../public.ts';
import type { Needs } from '../runtime/index.ts';
import {
  Auth,
  AuthState,
  Server,
  ServerLive,
  Session,
  Todos,
} from './fixtures.ts';

const sessionOf = (name: string) =>
  Layer.effect(
    Session,
    Effect.map(SubscriptionRef.make(name), (user) => ({
      user,
      logOut: Effect.void,
    })),
  );

expectTypeOf<Needs<typeof Auth>>().toEqualTypeOf<Server>();
Runtime.scoped(Auth, { layer: ServerLive });
// @ts-expect-error Server is needed, and no Layer gives it
Runtime.scoped(Auth);

const Orphan = Actor.define('Orphan', {}).build({
  children: { todos: Actor.child(Todos) },
});
Runtime.scoped(Orphan, { layer: sessionOf('ada') });
// @ts-expect-error Session is still needed: nothing above Todos Provides it
Runtime.scoped(Orphan);

const ProvidedElsewhere = Actor.define('ProvidedElsewhere', {
  state: AuthState,
}).build({
  init: () => ({ state: { _tag: 'Checking' } }),
  states: {
    Anonymous: { children: { todos: Actor.child(Todos) } },
    Authenticated: {
      provides: {
        capabilities: [Session],
        layer: (self) =>
          Layer.unwrap(
            Effect.map(self.get, ({ state }) => sessionOf(state.user)),
          ),
      },
    },
  },
});
// @ts-expect-error Session reaches Authenticated only, and Todos lives in Anonymous
Runtime.scoped(ProvidedElsewhere);

const ProvidedAtTop = Actor.define('ProvidedAtTop', {
  state: AuthState,
}).build({
  init: () => ({ state: { _tag: 'Checking' } }),
  provides: { capabilities: [Session], layer: () => sessionOf('ada') },
  states: { Anonymous: { children: { todos: Actor.child(Todos) } } },
});
expectTypeOf<Needs<typeof ProvidedAtTop>>().toEqualTypeOf<never>();
Runtime.scoped(ProvidedAtTop);

Actor.define('Greedy', {}).build({
  workers: {
    // @ts-expect-error Server is not in Requires
    check: { run: () => Effect.flatMap(Server, (s) => s.checkSession) },
  },
});
Actor.define('Asks', { requires: [Server] }).build({
  workers: {
    check: { run: () => Effect.flatMap(Server, (s) => s.checkSession) },
  },
});

Actor.define('Narrowed', { state: AuthState }).build({
  init: () => ({ state: { _tag: 'Checking' } }),
  states: {
    Anonymous: {
      provides: {
        capabilities: [Session],
        layer: (self) =>
          Layer.unwrap(
            Effect.map(self.get, ({ state }) =>
              // @ts-expect-error Anonymous has no user
              sessionOf(state.user),
            ),
          ),
      },
    },
  },
});
