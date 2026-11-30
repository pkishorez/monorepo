import { Schema } from 'effect';
import type { Codec, Value } from '../../route/index.ts';

/*
 * Kabuki's part of a Page's Props, `route`: where it sits, and what the
 * Router hands down besides, out of its type.
 */

/**
 * Kabuki's part of a Page's Props: where it sits. `page` is the Route one
 * level down, if the URL goes on, so a View can tell which of its pages is
 * open.
 */
export interface Where<Page = Value> {
  /** Its dotted name, `Team.Project`; the root's is `''`. */
  readonly name: string;
  /** The Route one level down, if the URL goes on. */
  readonly page?: Page;
  /** Every path param down to it, its ancestors' too. */
  readonly params: Readonly<Record<string, unknown>>;
  /** The URL's path when it names no place; only the root sees one. */
  readonly notFound: string | null;
  /**
   * The Route one level down of the history entry under the one shown, when
   * the Router keeps the page below (`Router.define(App, { below: true })`):
   * only the root sees one. Its pages there are `Page.below(children)`.
   */
  readonly below?: Page;
}

/**
 * What a Page's `route` carries besides, which its pages are made from: out
 * of its type, so a page never reads it.
 */
export interface Carried<Page = Value> extends Where<Page> {
  /**
   * How many Reloads anew have landed: a page with a Loader is made again
   * by each, so the data it showed, no one's any more, goes with it.
   */
  readonly renew?: number;
}

export const whereSchema = (page: Codec<unknown> | undefined) =>
  Schema.Struct({
    name: Schema.String,
    ...(page
      ? { page: Schema.optionalKey(page), below: Schema.optionalKey(page) }
      : {}),
    params: Schema.Record(Schema.String, Schema.Unknown),
    notFound: Schema.NullOr(Schema.String),
    renew: Schema.optionalKey(Schema.Number),
  });
