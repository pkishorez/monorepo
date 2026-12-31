import { Option, Schema } from 'effect';

export const cardIn = <A, Card>(
  schema: Schema.Codec<A, unknown>,
  card: (answer: A) => Card,
) => {
  const read = Schema.decodeUnknownOption(Schema.fromJsonString(schema));
  return (answer: unknown): Card | null =>
    Option.getOrNull(Option.map(read(answer), card));
};
