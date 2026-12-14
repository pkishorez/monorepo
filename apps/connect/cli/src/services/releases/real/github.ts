import { Effect, Schema } from 'effect';
import { belowMinimum } from '@kestack/connect-plugin-contract/shared';
import {
  releaseAsset,
  releaseTag,
  versionOfTag,
} from '@kestack/connect-plugin-contract/package';
import { ReleaseUnavailable } from '../contract/index.js';

const Refs = Schema.Array(Schema.Struct({ ref: Schema.String }));

interface Listing {
  readonly etag: string | null;
  readonly newest: string | null;
  readonly until: number;
}

export interface Picked {
  readonly version: string;
  readonly url: string;
  readonly tag: string;
  readonly asset: string;
}

export interface GitHubOptions {
  readonly fetch: typeof globalThis.fetch;
  readonly checkEvery: number;
  readonly now: () => number;
}

const API = 'https://api.github.com';

const PAGES = 10;

const TAGS = 'refs/tags/';

const HEADERS = {
  accept: 'application/vnd.github+json',
  'user-agent': 'ke-connect',
  'x-github-api-version': '2022-11-28',
};

const unavailable = (why: string) => new ReleaseUnavailable({ why });

const messageOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

const limitedUntil = (response: Response) => {
  const limited =
    (response.status === 403 || response.status === 429) &&
    response.headers.get('x-ratelimit-remaining') === '0';
  const reset = Number(response.headers.get('x-ratelimit-reset'));
  return limited && Number.isFinite(reset) ? reset * 1000 : null;
};

const nextOf = (response: Response) =>
  /<([^>]+)>;\s*rel="next"/.exec(response.headers.get('link') ?? '')?.[1] ??
  null;

const newestOf = (
  refs: ReadonlyArray<string>,
  plugin: string,
): string | null => {
  let best: string | null = null;
  for (const ref of refs) {
    if (!ref.startsWith(TAGS)) continue;
    const version = versionOfTag(plugin, ref.slice(TAGS.length));
    if (version === null || version.includes('-')) continue;
    if (best === null || belowMinimum(best, version)) best = version;
  }
  return best;
};

const pickedOf = (
  owner: string,
  repo: string,
  plugin: string,
  version: string,
): Picked => {
  const tag = releaseTag(plugin, version);
  const asset = releaseAsset(plugin, version);
  return {
    version,
    tag,
    asset,
    url: `https://github.com/${owner}/${repo}/releases/download/${encodeURIComponent(tag)}/${encodeURIComponent(asset)}`,
  };
};

export const gitHub = (options: GitHubOptions) => {
  const listingsCache = new Map<string, Listing>();

  const stale = (key: string, why: string) => {
    const kept = listingsCache.get(key);
    return kept === undefined
      ? Effect.fail(unavailable(why))
      : Effect.succeed(kept.newest);
  };

  const ask = (url: string, etag: string | null) =>
    Effect.result(
      Effect.tryPromise(() =>
        options.fetch(url, {
          headers:
            etag === null ? HEADERS : { ...HEADERS, 'if-none-match': etag },
        }),
      ),
    );

  const newestTagged = (
    owner: string,
    repo: string,
    plugin: string,
  ): Effect.Effect<string | null, ReleaseUnavailable> =>
    Effect.gen(function* () {
      const where = `${owner}/${repo}`;
      const key = `${where}#${plugin}`;
      const kept = listingsCache.get(key);
      const at = options.now();
      if (kept !== undefined && at < kept.until) return kept.newest;
      const next = at + options.checkEvery;
      const refs: Array<string> = [];
      let etag: string | null = null;
      let url: string | null =
        `${API}/repos/${where}/git/matching-refs/tags/${encodeURIComponent(releaseTag(plugin, ''))}?per_page=100`;
      for (let page = 0; url !== null && page < PAGES; page++) {
        const answered = yield* ask(
          url,
          page === 0 ? (kept?.etag ?? null) : null,
        );
        if (answered._tag === 'Failure')
          return yield* stale(
            key,
            `GitHub could not be reached for ${where}: ${messageOf(answered.failure.cause)}`,
          );
        const response = answered.success;
        if (page === 0 && response.status === 304 && kept !== undefined) {
          listingsCache.set(key, { ...kept, until: next });
          return kept.newest;
        }
        const limited = limitedUntil(response);
        if (limited !== null) {
          if (kept !== undefined)
            listingsCache.set(key, { ...kept, until: limited });
          return yield* stale(
            key,
            `GitHub's rate limit for this machine is reached until ${new Date(limited).toISOString()}`,
          );
        }
        if (!response.ok)
          return yield* stale(
            key,
            `GitHub answered ${response.status} for the tags of ${plugin} in ${where}`,
          );
        const listed = yield* Effect.tryPromise(() => response.json()).pipe(
          Effect.flatMap(Schema.decodeUnknownEffect(Refs)),
          Effect.mapError(() =>
            unavailable(
              `GitHub's tags of ${plugin} in ${where} cannot be read`,
            ),
          ),
        );
        if (page === 0) etag = response.headers.get('etag');
        refs.push(...listed.map(({ ref }) => ref));
        url = nextOf(response);
      }
      const newest = newestOf(refs, plugin);
      listingsCache.set(key, { etag, newest, until: next });
      return newest;
    });

  const download = (picked: Picked) =>
    Effect.tryPromise({
      try: async () => {
        const response = await options.fetch(picked.url, {
          headers: {
            accept: 'application/octet-stream',
            'user-agent': HEADERS['user-agent'],
          },
        });
        if (response.status === 404)
          throw new Error(
            `the Release ${picked.tag} has no asset ${picked.asset}`,
          );
        if (!response.ok) throw new Error(`it answered ${response.status}`);
        return new Uint8Array(await response.arrayBuffer());
      },
      catch: (cause) =>
        unavailable(`Could not download ${picked.url}: ${messageOf(cause)}`),
    });

  return {
    newest: (owner: string, repo: string, plugin: string) =>
      Effect.flatMap(newestTagged(owner, repo, plugin), (version) =>
        version === null
          ? Effect.fail(
              unavailable(
                `github.com/${owner}/${repo} has no tag ${releaseTag(plugin, '<version>')}`,
              ),
            )
          : Effect.succeed(pickedOf(owner, repo, plugin, version)),
      ),
    download,
  };
};
