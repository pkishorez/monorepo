import { Effect, Schema } from 'effect';
import {
  belowMinimum,
  releaseAsset,
  releaseTag,
  versionOfTag,
} from '@kestack/connect-protocol/package';
import { ReleaseUnavailable } from '../contract/index.js';

const GitHubRelease = Schema.Struct({
  tag_name: Schema.String,
  draft: Schema.Boolean,
  prerelease: Schema.Boolean,
  assets: Schema.Array(
    Schema.Struct({
      name: Schema.String,
      browser_download_url: Schema.String,
    }),
  ),
});
type GitHubRelease = typeof GitHubRelease.Type;

const Listed = Schema.Array(GitHubRelease);

interface Listing {
  readonly etag: string | null;
  readonly releases: ReadonlyArray<GitHubRelease>;
  readonly until: number;
}

export interface Picked {
  readonly version: string;
  readonly url: string;
}

export interface GitHubOptions {
  readonly fetch: typeof globalThis.fetch;
  readonly checkEvery: number;
  readonly now: () => number;
}

const API = 'https://api.github.com';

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

export const pick = (
  releases: ReadonlyArray<GitHubRelease>,
  plugin: string,
): Picked | null => {
  let best: Picked | null = null;
  for (const release of releases) {
    if (release.draft || release.prerelease) continue;
    const version = versionOfTag(plugin, release.tag_name);
    if (version === null) continue;
    const asset = release.assets.find(
      ({ name }) => name === releaseAsset(plugin, version),
    );
    if (asset === undefined) continue;
    if (best === null || belowMinimum(best.version, version))
      best = { version, url: asset.browser_download_url };
  }
  return best;
};

export const gitHub = (options: GitHubOptions) => {
  const listings = new Map<string, Listing>();

  const stale = (repo: string, why: string) => {
    const kept = listings.get(repo);
    return kept === undefined
      ? Effect.fail(unavailable(why))
      : Effect.succeed(kept.releases);
  };

  const list = (
    owner: string,
    repo: string,
  ): Effect.Effect<ReadonlyArray<GitHubRelease>, ReleaseUnavailable> =>
    Effect.gen(function* () {
      const key = `${owner}/${repo}`;
      const kept = listings.get(key);
      const at = options.now();
      if (kept !== undefined && at < kept.until) return kept.releases;
      const answered = yield* Effect.result(
        Effect.tryPromise(() =>
          options.fetch(`${API}/repos/${key}/releases?per_page=100`, {
            headers:
              kept?.etag == null
                ? HEADERS
                : { ...HEADERS, 'if-none-match': kept.etag },
          }),
        ),
      );
      if (answered._tag === 'Failure')
        return yield* stale(
          key,
          `GitHub could not be reached for ${key}: ${messageOf(answered.failure.cause)}`,
        );
      const response = answered.success;
      const next = at + options.checkEvery;
      if (response.status === 304 && kept !== undefined) {
        listings.set(key, { ...kept, until: next });
        return kept.releases;
      }
      const limited = limitedUntil(response);
      if (limited !== null) {
        if (kept !== undefined) listings.set(key, { ...kept, until: limited });
        return yield* stale(
          key,
          `GitHub's rate limit for this machine is reached until ${new Date(limited).toISOString()}`,
        );
      }
      if (!response.ok)
        return yield* stale(
          key,
          `GitHub answered ${response.status} for the Releases of ${key}`,
        );
      const releases = yield* Effect.tryPromise(() => response.json()).pipe(
        Effect.flatMap(Schema.decodeUnknownEffect(Listed)),
        Effect.mapError(() =>
          unavailable(`GitHub's list of Releases of ${key} cannot be read`),
        ),
      );
      listings.set(key, {
        etag: response.headers.get('etag'),
        releases,
        until: next,
      });
      return releases;
    });

  const download = (url: string) =>
    Effect.tryPromise({
      try: async () => {
        const response = await options.fetch(url, {
          headers: {
            accept: 'application/octet-stream',
            'user-agent': HEADERS['user-agent'],
          },
        });
        if (!response.ok) throw new Error(`it answered ${response.status}`);
        return new Uint8Array(await response.arrayBuffer());
      },
      catch: (cause) =>
        unavailable(`Could not download ${url}: ${messageOf(cause)}`),
    });

  return {
    newest: (owner: string, repo: string, plugin: string) =>
      Effect.flatMap(list(owner, repo), (releases) => {
        const picked = pick(releases, plugin);
        return picked === null
          ? Effect.fail(
              unavailable(
                `github.com/${owner}/${repo} has no Release tagged ${releaseTag(plugin, '<version>')} with ${releaseAsset(plugin, '<version>')}`,
              ),
            )
          : Effect.succeed(picked);
      }),
    download,
  };
};
