import { Schema } from 'effect';

export const Card = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  line: Schema.NullOr(Schema.String),
  picture: Schema.NullOr(Schema.String),
});

export const ShownCards = Schema.Struct({
  collection: Schema.String,
  app: Schema.optionalKey(Schema.String),
  computerId: Schema.optionalKey(Schema.String),
  cards: Schema.Array(Card),
  rows: Schema.optionalKey(Schema.Array(Schema.Unknown)),
});

export type Card = typeof Card.Type;

export type ShownCards = typeof ShownCards.Type;
