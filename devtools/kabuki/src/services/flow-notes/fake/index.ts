import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { NotedFlows } from '../../../server/rpc/session/contract/index.ts';
import { FlowNotes } from '../contract/index.ts';

const Kept = Schema.Struct({
  notes: NotedFlows,
  ticked: Schema.Struct({
    flaggedAt: Schema.Number,
    flows: Schema.Array(Schema.String),
  }),
});

export const flowNotes = Fake.make({
  name: 'flow notes',
  state: Kept,
  initial: {
    notes: { flagged: null, tested: {} },
    ticked: { flaggedAt: 0, flows: [] },
  },
  controls: {
    Flagged: Fake.control(
      Kept,
      Schema.Struct({ flows: Schema.Array(Schema.String) }).annotate({
        description: 'An agent flagged these flows as the ones it changed',
      }),
      ({ flows }, state) =>
        SubscriptionRef.update(state, ({ notes, ticked }) => ({
          ticked,
          notes: {
            ...notes,
            flagged: { at: (notes.flagged?.at ?? 0) + 1, flows },
          },
        })),
    ),
    Tested: Fake.control(
      Kept,
      Schema.Struct({
        id: Schema.String,
        why: Schema.NullOr(Schema.String),
      }).annotate({
        description: 'An agent played this flow, and it passed or says why not',
      }),
      ({ id, why }, state) =>
        SubscriptionRef.update(state, ({ notes, ticked }) => ({
          ticked,
          notes: { ...notes, tested: { ...notes.tested, [id]: why } },
        })),
    ),
  },
  layer: (state) =>
    Layer.succeed(FlowNotes)({
      read: Effect.map(SubscriptionRef.get(state), ({ notes }) => notes),
      seen: (flaggedAt) =>
        Effect.map(SubscriptionRef.get(state), ({ ticked }) =>
          ticked.flaggedAt === flaggedAt ? ticked.flows : [],
        ),
      keepSeen: (ticked) =>
        SubscriptionRef.update(state, (kept) => ({ ...kept, ticked })),
    }),
});
