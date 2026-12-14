import { Effect, Layer } from 'effect';
import { NotCleared, Opening } from '../contract/index.js';

interface DeviceOpening {
  readonly lastAccount: Effect.Effect<string | null>;
  readonly tidy: Effect.Effect<void>;
  readonly remember: (account: string | null) => Effect.Effect<void>;
  readonly keepAccounts: (
    keep: ReadonlyArray<string>,
  ) => Effect.Effect<void, unknown>;
  readonly keepComputers: (
    account: string,
    keep: ReadonlyArray<string>,
  ) => Effect.Effect<void, unknown>;
}

const whyOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

export const openingLayer = (options: {
  readonly device: DeviceOpening;
  readonly closed: () => Promise<void>;
  readonly reload: () => void;
}): Layer.Layer<Opening> => {
  const { device, closed, reload } = options;
  return Layer.succeed(
    Opening,
    Opening.of({
      lastAccount: device.lastAccount,
      remember: (account) =>
        Effect.andThen(device.tidy, device.remember(account)).pipe(
          Effect.ignore,
        ),
      clear: Effect.promise(closed).pipe(
        Effect.andThen(device.keepAccounts([])),
        Effect.mapError((cause) => new NotCleared({ why: whyOf(cause) })),
      ),
      reload: Effect.sync(reload),
      tidy: (plan) =>
        plan._tag === 'Accounts'
          ? device.keepAccounts(plan.keep)
          : device.keepComputers(plan.account, plan.keep),
    }),
  );
};
