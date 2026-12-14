import { Effect } from 'effect';
import { HUB_PAGE } from '@kestack/connect-plugin-contract/shared';
import type { Local, LocalPagesError } from '@kestack/plugin-local-pages';
import type { Cloud } from '../../cloud/contract/index.ts';
import { type Kept, type PageAt, PageRefused } from '../contract/index.ts';

const VERSION_PARAM = 'connect-version';

const refused = (why: string) => new PageRefused({ why });

const whyOf = (plugin: string, error: LocalPagesError) => {
  switch (error.reason) {
    case 'Corrupt':
      return `${plugin} changed while it downloaded. Try again.`;
    case 'NotFound':
      return `${plugin} has no page to download yet.`;
    default:
      return `Couldn’t download ${plugin}: ${error.message}`;
  }
};

const withVersion = (url: string, version: string) => {
  const at = new URL(url);
  at.searchParams.set(VERSION_PARAM, version);
  return at.href;
};

const named = (plugin: string) =>
  plugin === HUB_PAGE
    ? Effect.fail(refused(`${plugin} can’t open on this phone.`))
    : Effect.void;

export const installerOver = (cloud: Cloud['Service'], local: Local) => {
  const fromCloud = <A>(
    effect: Effect.Effect<A, { readonly reason: string }>,
  ) => Effect.mapError(effect, ({ reason }) => refused(reason));

  const kept = (plugin: string) =>
    local.list.pipe(
      Effect.orElseSucceed(() => []),
      Effect.map((listed): Kept | null => {
        const found = listed.find(({ name }) => name === plugin);
        return found === undefined
          ? null
          : {
              url: withVersion(found.url, found.version),
              version: found.version,
              installedAt: found.installedAt,
            };
      }),
    );

  const install = (at: PageAt) =>
    Effect.gen(function* () {
      yield* named(at.plugin);
      const source = yield* fromCloud(cloud.bundleSource(at));
      const failed = (error: LocalPagesError) =>
        refused(whyOf(at.plugin, error));
      const installed = yield* local
        .install({
          name: at.plugin,
          manifestUrl: source.url,
          headers: source.headers,
        })
        .pipe(Effect.mapError(failed));
      const url = yield* local.urlFor(at.plugin).pipe(Effect.mapError(failed));
      return {
        url: withVersion(url, installed.version),
        version: installed.version,
        installedAt: installed.installedAt,
      } satisfies Kept;
    });

  const served = (at: PageAt) =>
    Effect.andThen(
      named(at.plugin),
      fromCloud(Effect.map(cloud.bundle(at), ({ version }) => version)),
    );

  return { kept, install, served };
};
