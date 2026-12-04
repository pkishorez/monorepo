import { Context, Data } from 'effect';
import type { Effect, Stream } from 'effect';
import type { PluginPage } from '@kestack/connect-plugin/ui';
import type { Listings } from '@kestack/connect-registry';

export class Plugins extends Context.Service<
  Plugins,
  {
    readonly listed: (
      computer: Computer,
    ) => Stream.Stream<Listings, PluginUnavailable>;
    readonly component: (
      from: From,
      hash: string,
    ) => Effect.Effect<Component, PluginUnavailable>;
    readonly page: (
      from: From,
      hash: string,
    ) => Effect.Effect<string, PluginUnavailable>;
  }
>()('Connect/service/Plugins') {}

export class PluginUnavailable extends Data.TaggedError('PluginUnavailable')<{
  readonly why: string;
}> {}

export interface Computer {
  readonly id: string;
  readonly url: string;
  readonly key: string;
}

export type From =
  | { readonly _tag: 'Cloud' }
  | { readonly _tag: 'Computer'; readonly computer: Computer };

export interface Component {
  readonly page: PluginPage;
  readonly css: string | null;
}
