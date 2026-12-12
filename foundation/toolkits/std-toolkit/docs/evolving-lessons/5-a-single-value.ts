import { Effect, Schema } from 'effect';
import { ValueESchema } from '@kestack/std-toolkit/eschema';

const Status = ValueESchema.make(
  'Status',
  Schema.Literals(['draft', 'published']),
)
  .evolve(
    'v2',
    Schema.Literals(['draft', 'review', 'published']),
    (value) => value,
  )
  .build();

const stored = Effect.runSync(Schema.encodeEffect(Status.schema)('review'));
const fromBefore = Effect.runSync(
  Schema.decodeUnknownEffect(Status.schema)('draft'),
);

console.log({ stored, fromBefore });
