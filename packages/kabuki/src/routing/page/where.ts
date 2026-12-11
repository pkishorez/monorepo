import { Schema } from 'effect';
import type { Codec, Value } from './route/index.ts';

export interface Where<Page = Value> {
  readonly name: string;
  readonly page?: Page;
  readonly params: Readonly<Record<string, unknown>>;
  readonly notFound: string | null;
}

export interface Carried<Page = Value> extends Where<Page> {
  readonly renew?: number;
}

export const whereSchema = (page: Codec<unknown> | undefined) =>
  Schema.Struct({
    name: Schema.String,
    ...(page ? { page: Schema.optionalKey(page) } : {}),
    params: Schema.Record(Schema.String, Schema.Unknown),
    notFound: Schema.NullOr(Schema.String),
    renew: Schema.optionalKey(Schema.Number),
  });
