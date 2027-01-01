import { Effect, Layer, Schema } from 'effect';
import {
  NOTED_FLOWS_FILE,
  NO_NOTED_FLOWS,
  NotedFlows,
} from '../../../server/rpc/session/contract/index.ts';
import { FlowNotes } from '../contract/index.ts';

const Ticked = Schema.fromJsonString(
  Schema.Struct({
    flaggedAt: Schema.Number,
    flows: Schema.Array(Schema.String),
  }),
);

export const noFlowNotes = Layer.succeed(FlowNotes)({
  read: Effect.succeed(NO_NOTED_FLOWS),
  seen: () => Effect.succeed([]),
  keepSeen: () => Effect.void,
});

export const flowNotesAt = (base: string) => {
  const key = `@kestack/devtools-kabuki:${base}:checked-flows`;
  return Layer.succeed(FlowNotes)({
    read: Effect.tryPromise(async () => {
      const answer = await fetch(`${base}${NOTED_FLOWS_FILE}`, {
        cache: 'no-store',
      });
      return answer.json() as Promise<unknown>;
    }).pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(NotedFlows)),
      Effect.orElseSucceed(() => NO_NOTED_FLOWS),
    ),
    seen: (flaggedAt) =>
      Effect.try(() => localStorage.getItem(key)).pipe(
        Effect.flatMap(Schema.decodeUnknownEffect(Ticked)),
        Effect.map((kept) => (kept.flaggedAt === flaggedAt ? kept.flows : [])),
        Effect.orElseSucceed(() => []),
      ),
    keepSeen: (asked) =>
      Effect.ignore(
        Effect.try(() => localStorage.setItem(key, JSON.stringify(asked))),
      ),
  });
};
