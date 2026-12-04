import {
  Cause,
  Context,
  Deferred,
  Effect,
  Exit,
  Pull,
  Scope,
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

/*
 * The Host: what the Runtime gives the Instances it runs, and an Instance's
 * own code made from it: its Self, and a way to run its Workers, reads,
 * Commands and Provides as that Instance.
 */

/** What the Runtime gives the Instances it runs. */
export interface Host {
  /** Hand a Message to any Instance, through the one Mailbox, and say what became of it. */
  readonly send: (to: Address, message: Tagged, from: From) => Sent;
  /** Keep a value a read set, through the one Mailbox, while `alive` says the read still runs. */
  readonly set: (
    to: Address,
    data: DataSetEntry['data'],
    from: DataSetEntry['from'],
    alive: () => boolean,
  ) => void;
  /** The app's Time. */
  readonly now: () => number;
  /** The Capabilities of the app's Layer. */
  readonly services: Context.Context<never>;
  /** Told of every failure of a Worker, read, Command, Provide or the app's Layer, for the Work report. */
  readonly failed: (failure: WorkFailure) => void;
}

/** Capabilities that may still be building: the ones from above, or the ones handed below. */
export type Services = Deferred.Deferred<Context.Context<never>>;

export type AnySelf = Self<
  unknown,
  Tagged,
  Tagged,
  unknown,
  Readonly<Record<string, DataEntry<unknown, unknown>>>
>;

/** The work running now, which `self.send` stamps as who Sent the Message. */
const Sending = Context.Reference<From | undefined>('@kestack/kabuki/Sending', {
  defaultValue: () => undefined,
});

/**
 * An Instance's own code: its Self, always reading what it holds now, and a
 * way to run its Workers, reads, Commands and Provides as that Instance,
 * once the Capabilities from above are built.
 */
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
    // Outside any Worker or Command, what the Instance Provides Sent it.
    send: (message) =>
      Effect.flatMap(Effect.service(Sending), (from) =>
        Effect.sync(
          () =>
            void host.send(
              instance.address,
              message,
              from ?? { kind: 'provides', instance: instance.address },
            ),
        ),
      ),
    get: SubscriptionRef.get(data),
    changes: SubscriptionRef.changes(data),
    now: Effect.sync(host.now),
  };

  /**
   * Run work as this Instance, once the Capabilities from above are built.
   * `immediate` starts it at once, before the Runtime goes on; `key` names
   * what a read reads for in a failure.
   */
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
    /** The Capabilities from above, once built: what Workers, Commands and Operations run with. */
    above,
    /** The app's Time now. */
    now: host.now,
    set: (next: Instance) =>
      Effect.runSyncWith(host.services)(
        SubscriptionRef.set(data, heldOf(definition, next)),
      ),
    /** Send this Instance a Message as `from`, and say what became of it. */
    deliver: (message: Tagged, from: From): Sent =>
      host.send(instance.address, message, from),
    /** Keep a value a read of this Instance set, while `alive` says the read still runs. */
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

/** The work an Instance forks as itself, which Sends as that work. */
type Forked = Extract<From, { readonly kind: 'worker' | 'data' | 'command' }>;

/**
 * Run an Effect in a Scope, reporting any failure but being stopped to the
 * console, and to `failed`. `immediate` starts it at once, before the
 * caller goes on.
 */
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

/**
 * Being stopped. In effect 4.0.0 an interrupted Stream of a SubscriptionRef's
 * changes ends in `Done` instead of an interrupt.
 */
export const stopped = (cause: Cause.Cause<unknown>) =>
  Cause.hasInterruptsOnly(cause) || Pull.isDoneCause(cause);
