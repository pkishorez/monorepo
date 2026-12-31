import { Effect, Schema } from 'effect';

export class NotDone extends Schema.TaggedError<NotDone>()('NotDone', {
  message: Schema.String,
}) {}

export const STOPPING = 'Connect is stopping.';

export const notDone = (message: string) => new NotDone({ message });

export const orNotDone = <A, R>(
  work: Effect.Effect<A, { readonly _tag: string; readonly why?: string }, R>,
) =>
  Effect.mapError(work, (error) =>
    error instanceof NotDone ? error : notDone(error.why ?? STOPPING),
  );
