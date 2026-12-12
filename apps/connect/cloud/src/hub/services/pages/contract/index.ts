import { Context, Schema } from 'effect';
import type { Effect, Stream } from 'effect';
import type {
  FetchAsked,
  FetchPart,
  HostPage,
  HostRefused,
} from '@kestack/connect-protocol/frame';

export class Pages extends Context.Service<
  Pages,
  {
    readonly url: (plugin: string) => Effect.Effect<string | null>;
    readonly back: Effect.Effect<Back | null>;
    readonly open: (url: string) => Effect.Effect<void>;
    readonly local: Effect.Effect<boolean>;
    readonly page: (plugin: string) => HostPage | null;
    readonly prepare: (at: PageAt) => Effect.Effect<Kept, PageRefused>;
    readonly update: (at: PageAt) => Effect.Effect<Kept, PageRefused>;
    readonly check: (at: PageAt) => Effect.Effect<string | null, PageRefused>;
    readonly kept: (plugin: string) => Stream.Stream<Kept | null>;
    readonly relay: (
      at: PageAt,
      asked: FetchAsked,
    ) => Stream.Stream<FetchPart, HostRefused>;
  }
>()('Device/service/Pages') {}

export class PageRefused extends Schema.TaggedError<PageRefused>()(
  'PageRefused',
  { why: Schema.String },
) {}

export interface Back {
  readonly to: string;
  readonly hub: string;
}

export interface PageAt {
  readonly plugin: string;
  readonly account: string;
}

export interface Kept {
  readonly url: string;
  readonly version: string;
  readonly installedAt: number;
}
