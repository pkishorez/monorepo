import { Schema } from 'effect';
import type { Codec, Value } from './route/index.ts';

export interface Where<Page = Value> {
  /** Its dotted name, `Team.Project`; the root's is `''`. */
  readonly name: string;
  /** The Route one level down, if the URL goes on. */
  readonly page?: Page;
  /** Every path param down to it, its ancestors' too. */
  readonly params: Readonly<Record<string, unknown>>;
  /** The URL's path when it names no place; only the root sees one. */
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
