import { plugin as pluginFor } from '@kestack/web-platform/plugins';
import { Context, Layer, type Effect, type Stream } from 'effect';
import {
  PLUGIN_NAME,
  type LiveStatusEndOptions,
  type LiveStatusEntry,
  type LiveStatusInput,
  type LiveStatusPlugin,
} from '../contract/index.ts';
import { bridge } from './bridge.ts';
import { LiveStatusError } from './error.ts';
import type { LiveStatusSupport } from './support.ts';

export { LiveStatusError };
export {
  foldGroups,
  formatBodySummary,
  formatBytes,
  progressRatio,
} from '../shared/index.ts';
export type {
  LiveStatusBody,
  LiveStatusEndOptions,
  LiveStatusEntry,
  LiveStatusIcon,
  LiveStatusInput,
  LiveStatusListItem,
  LiveStatusState,
  LiveStatusUnit,
} from '../contract/index.ts';
export type {
  FallbackReason,
  LiveStatusSupport,
  LiveStatusVia,
} from './support.ts';

const plugin = (): LiveStatusPlugin =>
  pluginFor<LiveStatusPlugin>(PLUGIN_NAME, {
    web: () =>
      import('./browser/index.ts').then((page) => new page.LiveStatusWeb()),
  });

export class LiveStatus extends Context.Service<
  LiveStatus,
  {
    readonly support: Effect.Effect<LiveStatusSupport>;
    readonly upsert: (
      input: LiveStatusInput,
    ) => Effect.Effect<LiveStatusEntry, LiveStatusError>;
    readonly end: (
      options: LiveStatusEndOptions,
    ) => Effect.Effect<void, LiveStatusError>;
    readonly list: Effect.Effect<ReadonlyArray<LiveStatusEntry>>;
    readonly changes: Stream.Stream<ReadonlyArray<LiveStatusEntry>>;
  }
>()('@kestack/plugin-live-status') {
  static readonly layer: Layer.Layer<LiveStatus> = Layer.sync(LiveStatus, () =>
    bridge(plugin()),
  );
}
