import { Effect, Layer, Stream } from 'effect';
import type { PluginPage } from '@kestack/connect-plugin/ui';
import type { Listing } from '@kestack/connect-registry';
import { PluginUnavailable, Plugins } from '../contract/index.ts';

export const pluginsInTab = (fakes: ReadonlyArray<FakePlugin>) => {
  const byHash = (hash: string) =>
    Effect.suspend(() => {
      const found = fakes.find(({ listing }) => listing.hash === hash);
      return found === undefined
        ? Effect.fail(
            new PluginUnavailable({ why: `This tab has no Package ${hash}` }),
          )
        : Effect.succeed(found);
    });
  return Layer.succeed(
    Plugins,
    Plugins.of({
      listed: () =>
        Stream.concat(
          Stream.make(
            fakes.filter(({ local }) => local).map(({ listing }) => listing),
          ),
          Stream.never,
        ),
      component: (_, hash) =>
        Effect.flatMap(byHash(hash), (found) =>
          Effect.promise(found.page).pipe(
            Effect.map((loaded) => ({ page: loaded.default, css: null })),
          ),
        ),
      page: (_, hash) =>
        Effect.flatMap(byHash(hash), ({ html, listing }) =>
          html === null
            ? Effect.fail(
                new PluginUnavailable({
                  why: `${listing.name} has no page for a sandbox`,
                }),
              )
            : Effect.promise(html),
        ),
    }),
  );
};

export interface FakePlugin {
  readonly listing: Listing;
  readonly local: boolean;
  readonly page: () => Promise<{ readonly default: PluginPage }>;
  readonly html: (() => Promise<string>) | null;
}
