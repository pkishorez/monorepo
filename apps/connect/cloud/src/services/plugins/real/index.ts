import { Effect, Layer, Stream } from 'effect';
import { UI_CSS_FILE, UI_FILE, UI_HTML_FILE } from '@kestack/connect-plugin';
import { KEY_HEADER } from '@kestack/connect-plugin/link';
import type { PluginPage } from '@kestack/connect-plugin/ui';
import { RegistryClient } from '@kestack/connect-registry';
import {
  type Component,
  type Computer,
  type From,
  PluginUnavailable,
  Plugins,
} from '../contract/index.ts';

const registryAt = (computer: Computer) =>
  RegistryClient.layer(computer.url, {
    headers: { [KEY_HEADER]: computer.key },
  });

const registryOf = (from: From) =>
  from._tag === 'Cloud'
    ? RegistryClient.layer(location.origin)
    : registryAt(from.computer);

const textOf = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

const unavailable = (error: {
  readonly message?: string;
  readonly why?: string;
}) =>
  new PluginUnavailable({ why: error.why ?? error.message ?? String(error) });

const isPage = (value: unknown): value is PluginPage =>
  typeof value === 'object' &&
  value !== null &&
  'name' in value &&
  'Page' in value &&
  typeof value.Page === 'function';

const sharedInTheBrowserOnly = () =>
  import.meta.env.SSR
    ? Promise.reject(new Error('A Plugin page is drawn only in the browser.'))
    : import('./shared.ts');

const imported = async (code: string) => {
  const { linked } = await sharedInTheBrowserOnly();
  const url = URL.createObjectURL(
    new Blob([await linked(code)], { type: 'text/javascript' }),
  );
  try {
    return (await import(/* @vite-ignore */ url)) as {
      readonly default?: unknown;
    };
  } finally {
    URL.revokeObjectURL(url);
  }
};

const components = new Map<string, Component>();

const component = (from: From, hash: string) =>
  Effect.suspend(() => {
    const known = components.get(hash);
    if (known !== undefined) return Effect.succeed(known);
    return Effect.gen(function* () {
      const registry = yield* RegistryClient;
      const pkg = yield* registry.package(hash);
      if (pkg.files[UI_FILE] === undefined)
        return yield* new PluginUnavailable({
          why: `${pkg.name} has no page to draw inside Connect.`,
        });
      const code = textOf(yield* registry.file(hash, UI_FILE));
      const css =
        pkg.files[UI_CSS_FILE] === undefined
          ? null
          : textOf(yield* registry.file(hash, UI_CSS_FILE));
      const module = yield* Effect.tryPromise({
        try: () => imported(code),
        catch: (cause) =>
          new PluginUnavailable({
            why: `Its page did not load: ${cause instanceof Error ? cause.message : String(cause)}`,
          }),
      });
      if (!isPage(module.default))
        return yield* new PluginUnavailable({
          why: `${pkg.name}'s ui.mjs does not export a page made with PluginUi.define.`,
        });
      const made: Component = { page: module.default, css };
      components.set(hash, made);
      return made;
    }).pipe(
      Effect.provide(registryOf(from)),
      Effect.mapError((error) =>
        error instanceof PluginUnavailable ? error : unavailable(error),
      ),
    );
  });

const page = (from: From, hash: string) =>
  Effect.flatMap(RegistryClient, (registry) =>
    registry.file(hash, UI_HTML_FILE),
  ).pipe(
    Effect.map(textOf),
    Effect.provide(registryOf(from)),
    Effect.mapError(unavailable),
  );

const listed = (computer: Computer) =>
  Stream.unwrap(Effect.map(RegistryClient, (registry) => registry.list)).pipe(
    Stream.provide(registryAt(computer)),
    Stream.mapError(unavailable),
  );

export const pluginsLayer = Layer.succeed(
  Plugins,
  Plugins.of({ listed, component, page }),
);
