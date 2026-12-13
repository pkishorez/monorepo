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
    readonly kept: (plugin: string) => Effect.Effect<Kept | null>;
    readonly install: (at: PageAt) => Effect.Effect<Kept, PageRefused>;
    readonly served: (at: PageAt) => Effect.Effect<string, PageRefused>;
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
