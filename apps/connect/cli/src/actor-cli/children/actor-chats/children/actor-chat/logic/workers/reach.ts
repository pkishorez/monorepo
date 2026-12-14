import { Cause, Clock, Effect } from 'effect';
import { CHAT_CREDENTIAL_MAX_AGE } from '@kestack/connect-cloud-contract/forward';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { TargetAt } from '../../../../../../../services/target/contract/index.js';
import type { ChatShape } from '../shared/index.js';

interface Reads {
  readonly get: Effect.Effect<
    Pick<InstanceOf<typeof ChatShape>, 'model' | 'props'>
  >;
}

export const atOf = (self: Reads): Effect.Effect<TargetAt> =>
  Effect.gen(function* () {
    const { model, props } = yield* self.get;
    const now = yield* Clock.currentTimeMillis;
    const target = model.kept?.target ?? model.computerId;
    const credential =
      model.credential !== null &&
      now - model.credential.at <= CHAT_CREDENTIAL_MAX_AGE
        ? model.credential.value
        : null;
    return {
      plugin: model.plugin,
      target,
      credential,
      local: target === model.computerId ? props.local : null,
    };
  });

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const whyOf = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  if (isObject(error) && typeof error['why'] === 'string') return error['why'];
  return error instanceof Error ? error.message : String(error);
};

export const reported =
  (failed: (why: string, at: number) => Effect.Effect<unknown>) =>
  <A, E, R>(work: Effect.Effect<A, E, R>) =>
    work.pipe(
      Effect.asVoid,
      Effect.catchCause((cause) =>
        Cause.hasInterruptsOnly(cause)
          ? Effect.interrupt
          : Effect.flatMap(Clock.currentTimeMillis, (at) =>
              failed(whyOf(cause), at),
            ),
      ),
    );
