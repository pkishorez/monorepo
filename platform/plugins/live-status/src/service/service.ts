import { plugin as pluginFor } from '@kestack/web-platform/plugins';
import { Context, Effect, Layer, type Stream } from 'effect';
import {
  PLUGIN_NAME,
  type LiveStatusEndOptions,
  type LiveStatusEntry,
  type LiveStatusInput,
  type LiveStatusPlugin,
  type LiveStatusTheme,
  type LiveStatusThemeName,
} from '../contract/index.ts';
import { themeByName } from '../shared/index.ts';
import { bridge } from './bridge.ts';
import { LiveStatusError } from './error.ts';
import type { LiveStatusSupport } from './support.ts';

export { LiveStatusError };
export {
  foldGroups,
  formatBodySummary,
  formatBytes,
  LIVE_STATUS_THEMES,
  progressRatio,
  themeByName,
} from '../shared/index.ts';
export type {
  LiveStatusBody,
  LiveStatusEndOptions,
  LiveStatusEntry,
  LiveStatusIcon,
  LiveStatusInput,
  LiveStatusListItem,
  LiveStatusState,
  LiveStatusTheme,
  LiveStatusThemeName,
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

const currentDocumentTheme = (): LiveStatusTheme => {
  if (typeof document === 'undefined') return themeByName('dark');
  const attr = document.documentElement.getAttribute('data-ui-theme');
  if (attr !== null && attr !== '') return themeByName(attr);
  const prefersLight =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: light)').matches;
  return themeByName(prefersLight ? 'light' : 'dark');
};

const watchDocumentTheme = (
  apply: (theme: LiveStatusTheme) => void,
): (() => void) => {
  if (typeof document === 'undefined') return () => {};
  let last = '';
  const sync = () => {
    const next = currentDocumentTheme();
    if (next.name === last) return;
    last = next.name;
    apply(next);
  };
  sync();
  if (typeof MutationObserver === 'undefined') return () => {};
  const observer = new MutationObserver(sync);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-ui-theme'],
  });
  return () => observer.disconnect();
};

export class LiveStatus extends Context.Service<
  LiveStatus,
  {
    readonly support: Effect.Effect<LiveStatusSupport>;
    readonly setTheme: (
      theme: LiveStatusThemeName | LiveStatusTheme,
    ) => Effect.Effect<void>;
    readonly upsert: (
      input: LiveStatusInput,
    ) => Effect.Effect<LiveStatusEntry, LiveStatusError>;
    readonly end: (
      options: LiveStatusEndOptions,
    ) => Effect.Effect<void, LiveStatusError>;
    readonly list: Effect.Effect<ReadonlyArray<LiveStatusEntry>>;
    readonly changes: Stream.Stream<ReadonlyArray<LiveStatusEntry>>;
    readonly opened: Stream.Stream<string>;
  }
>()('@kestack/plugin-live-status') {
  static readonly layer: Layer.Layer<LiveStatus> = Layer.effect(
    LiveStatus,
    Effect.gen(function* () {
      const target = plugin();
      const service = bridge(target);
      yield* Effect.acquireRelease(
        Effect.sync(() =>
          watchDocumentTheme((theme) => {
            void target.setTheme(theme).catch(() => undefined);
          }),
        ),
        (stop) => Effect.sync(stop),
      );
      return service;
    }),
  );
}
