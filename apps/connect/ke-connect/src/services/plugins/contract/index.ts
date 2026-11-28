import { Context, type Stream } from 'effect';
import type { Release } from '../../../server/rpc/heartbeat/contract/index.js';
import type { PluginFolders } from '../../../http/plugin/contract/index.js';

export class Plugins extends Context.Service<
  Plugins,
  {
    readonly start: (run: PluginRun) => Stream.Stream<PluginEvent>;
  }
>()('Connect/service/Plugins') {}

export interface PluginRun {
  readonly name: string;
  readonly release: Release;
  readonly folders: PluginFolders;
  readonly socket: string;
  readonly host: string;
  readonly logFile: string;
}

export type PluginEvent =
  | { readonly _tag: 'Downloaded' }
  | { readonly _tag: 'Step'; readonly step: string }
  | { readonly _tag: 'Ready' }
  | {
      readonly _tag: 'Failed';
      readonly why: string;
      readonly log: ReadonlyArray<string>;
    };
