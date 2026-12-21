import { Context, Data } from 'effect';
import type { DateTime, Duration, Effect } from 'effect';

export class DownloadFailed extends Data.TaggedError('DownloadFailed')<{
  readonly name: string;
  readonly reason:
    | 'not-asked-right'
    | 'not-downloaded'
    | 'wrong-sha256'
    | 'not-unpacked'
    | 'disk';
  readonly message: string;
}> {}

export class Downloads extends Context.Service<Downloads, DownloadsShape>()(
  'CliPlatform/service/Downloads',
) {}

export interface DownloadsShape {
  readonly get: (wanted: Wanted) => Effect.Effect<string, DownloadFailed>;
  readonly getAt: (
    wanted: Wanted,
    at: string,
  ) => Effect.Effect<string, DownloadFailed>;
  readonly getUnpacked: (
    wanted: Wanted,
  ) => Effect.Effect<string, DownloadFailed>;
  readonly list: Effect.Effect<ReadonlyArray<Download>, DownloadFailed>;
  readonly cleanUp: (options: {
    readonly unusedFor: Duration.Input;
  }) => Effect.Effect<ReadonlyArray<Download>, DownloadFailed>;
  readonly sha256: (path: string) => Effect.Effect<string, DownloadFailed>;
}

export interface Wanted {
  readonly name: string;
  readonly url: string;
  readonly sha256: string;
}

export interface Download extends Wanted {
  readonly path: string;
  readonly size: number;
  readonly downloadedAt: DateTime.Utc;
  readonly lastUsedAt: DateTime.Utc;
}
