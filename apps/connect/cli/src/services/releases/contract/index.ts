import { Context, Data, type Effect } from 'effect';
import type {
  PluginSource,
  Reach,
  Runner,
} from '@kestack/connect-plugin-contract/shared';

export class ReleaseUnavailable extends Data.TaggedError('ReleaseUnavailable')<{
  readonly why: string;
}> {}

export class Releases extends Context.Service<
  Releases,
  {
    readonly newest: (
      plugin: string,
      source: PluginSource,
    ) => Effect.Effect<Release, ReleaseUnavailable>;
    readonly kept: (
      plugin: string,
      version: string,
    ) => Effect.Effect<Release | null>;
  }
>()('Cli/service/Releases') {}

export interface Release {
  readonly version: string;
  readonly folder: string;
  readonly title: string;
  readonly reach: Reach | null;
  readonly takesLinks?: boolean;
  readonly checks?: boolean;
  readonly runs?: ReadonlyArray<Runner>;
  readonly hostApi: number | null;
  readonly tables: string | null;
  readonly keys?: ReadonlyArray<string>;
  readonly actions?: number;
}
