import { Schema } from 'effect';

export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  why: Schema.String,
}) {}
