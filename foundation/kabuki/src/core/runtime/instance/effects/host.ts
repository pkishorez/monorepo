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
  AnyHeld,
  DataEntry,
  Self,
  Sent,
  Tagged,
} from '../../../actor/index.ts';
import type { Path } from '../../../snapshot/index.ts';
import type { DataSetEntry, From } from '../../../snapshot/index.ts';
import type { WorkFailure } from './status.ts';

export interface Target {
  readonly path: Path;
  readonly held: AnyHeld;
}

export interface Host {
  readonly send: (to: Target, message: Tagged, from: From) => Sent;
  readonly set: (
    to: Target,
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

export const makeOwn = (target: Target, host: Host, above: Services) => {
  const { path } = target;
  const data = Effect.runSyncWith(host.services)(
    SubscriptionRef.make<AnyHeld>(target.held),
  );

  const self: AnySelf = {
    id: path,
    send: (message) =>
      Effect.flatMap(Effect.service(Sending), (from) =>
        Effect.sync(() =>
          host.send(
            target,
            message,
            from ?? { kind: 'provides', instance: path },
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
      `${path} ${label}`,
      Effect.flatMap(Deferred.await(above), (services) =>
        effect.pipe(
          Effect.provideService(Sending, from),
          Effect.provideService(Scope.Scope, scope),
          Effect.provideContext(services),
        ),
      ) as Effect.Effect<unknown>,
      (failure) =>
        host.failed({
          path,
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
    path,
    self,
    above,
    now: host.now,
    set: (held: AnyHeld) =>
      Effect.runSyncWith(host.services)(SubscriptionRef.set(data, held)),
    deliver: (message: Tagged, from: From): Sent =>
      host.send(target, message, from),
    keep: (name: string, key: string, value: unknown, alive: () => boolean) =>
      host.set(
        target,
        { name, key, value },
        { kind: 'data', instance: path, name },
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
