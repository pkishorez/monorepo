import { Context, Schema } from 'effect';
import type { Effect } from 'effect';

export class Pages extends Context.Service<
  Pages,
  {
    readonly local: Effect.Effect<boolean>;
    readonly build: (at: PageAt) => Effect.Effect<Built, PageRefused>;
    readonly kept: (plugin: string) => Effect.Effect<Kept | null>;
    readonly install: (at: PageAt) => Effect.Effect<Kept, PageRefused>;
    readonly served: (at: PageAt) => Effect.Effect<string, PageRefused>;
  }
>()('Device/service/Pages') {}

export class PageRefused extends Schema.TaggedError<PageRefused>()(
  'PageRefused',
  { why: Schema.String },
) {}

export interface PageAt {
  readonly plugin: string;
  readonly account: string;
}

export interface Built {
  readonly url: string;
  readonly version: string;
}

export interface Kept {
  readonly url: string;
  readonly version: string;
  readonly installedAt: number;
}
