import {
  Cause,
  Context,
  Deferred,
  Effect,
  Exit,
  Option,
  Pull,
  Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import type {
  ActorDefinition,
  AnyHeld,
  DataEntry,
  Self,
  Sent,
  Tagged,
} from '../../actor/index.ts';
import { heldOf } from '../../snapshot/index.ts';
import type {
  Address,
  DataSetEntry,
  From,
  Instance,
} from '../../snapshot/index.ts';
import type { WorkFailure } from './work.ts';

export interface Host {
  readonly send: (to: Address, message: Tagged, from: From) => Sent;
  readonly set: (
    to: Address,
    data: DataSetEntry['data'],
    from: DataSetEntry['from'],
    alive: () => boolean,
  ) => void;
  readonly now: () => number;
  readonly services: Context.Context<never>;
  readonly failed: (failure: WorkFailure) => void;
}

export type Services = Deferred.Deferred<Context.Context<never>>;

export type AnySelf = Self<
  unknown,
  Tagged,
  Tagged,
  unknown,
  Readonly<Record<string, DataEntry<unknown, unknown>>>
>;

const Sending = Context.Reference<From | undefined>('@kestack/kabuki/Sending', {
  defaultValue: () => undefined,
});

export const makeOwn = (
  definition: ActorDefinition,
  instance: Instance,
  host: Host,
  above: Services,
) => {
  const data = Effect.runSyncWith(host.services)(
    SubscriptionRef.make<AnyHeld>(heldOf(definition, instance)),
  );

  const self: AnySelf = {
    id: instance.address,
    send: (message) =>
      Effect.flatMap(Effect.service(Sending), (from) =>
        Effect.sync(() =>
          host.send(
            instance.address,
            message,
            from ?? { kind: 'provides', instance: instance.address },
          ),
        ),
      ),
    get: SubscriptionRef.get(data),
    changes: SubscriptionRef.changes(data),
    until: (test: (held: AnyHeld) => boolean) =>
      Effect.flatMap(
        Stream.runHead(Stream.filter(SubscriptionRef.changes(data), test)),
        Option.match({
          onNone: () => Effect.never,
          onSome: (held) => Effect.succeed(held),
        }),
      ),
    now: Effect.sync(host.now),
  };

  const fork = (
    scope: Scope.Scope,
    label: string,
    from: Forked,
    effect: Effect.Effect<unknown, never, any>,
    options?: { readonly immediate?: boolean; readonly key?: string },
  ) => {
    const key =
      options?.key ?? ('key' in from && from.key !== undefined ? from.key : '');
    return forkIn(
      host,
      scope,
      `${instance.address} ${label}`,
      Effect.flatMap(Deferred.await(above), (services) =>
        effect.pipe(
          Effect.provideService(Sending, from),
          Effect.provideService(Scope.Scope, scope),
          Effect.provideContext(services),
        ),
      ) as Effect.Effect<unknown>,
      (failure) =>
        host.failed({
          address: instance.address,
          kind: from.kind,
          name: from.name,
          ...(key === '' ? {} : { key }),
          failure,
          at: host.now(),
        }),
      options?.immediate,
    );
  };

  return {
    address: instance.address,
    self,
    above,
    now: host.now,
    set: (next: Instance) =>
      Effect.runSyncWith(host.services)(
        SubscriptionRef.set(data, heldOf(definition, next)),
      ),
    deliver: (message: Tagged, from: From): Sent =>
      host.send(instance.address, message, from),
    keep: (name: string, key: string, value: unknown, alive: () => boolean) =>
      host.set(
        instance.address,
        { name, key, value },
        { kind: 'data', instance: instance.address, name },
        alive,
      ),
    fork,
  };
};

export type Own = ReturnType<typeof makeOwn>;

type Forked = Extract<From, { readonly kind: 'worker' | 'data' | 'command' }>;

export const forkIn = (
  host: Host,
  scope: Scope.Scope,
  label: string,
  effect: Effect.Effect<unknown>,
  failed: (failure: string) => void,
  immediate?: boolean,
) => {
  const fiber = Effect.runSyncWith(host.services)(
    Effect.forkIn(effect, scope, { startImmediately: immediate === true }),
  );
  fiber.addObserver((exit) => {
    if (Exit.isFailure(exit) && !stopped(exit.cause)) {
      const failure = Cause.pretty(exit.cause);
      console.error(`[@kestack/kabuki] ${label} failed:\n${failure}`);
      failed(failure);
    }
  });
  return fiber;
};

export const stopped = (cause: Cause.Cause<unknown>) =>
  Cause.hasInterruptsOnly(cause) || Pull.isDoneCause(cause);
