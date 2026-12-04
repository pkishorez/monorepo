import { existsSync, mkdtempSync, readFileSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Effect, Layer } from 'effect';
import { Downloads } from '../contract/index.js';
import { layer as downloadsLayer } from '../real/index.js';
import { layer as locksLayer } from '../../locks/real/index.js';

const withCache = <A, E>(
  use: (downloads: Downloads['Service'], cache: string) => Effect.Effect<A, E>,
) => {
  const cache = mkdtempSync(join(tmpdir(), 'kc2-downloads-'));
  return Effect.runPromise(
    Effect.flatMap(Downloads, (downloads) => use(downloads, cache)).pipe(
      Effect.provide(downloadsLayer(cache).pipe(Layer.provide(locksLayer))),
    ),
  );
};

describe('Downloads', () => {
  it('makes a file with no hash known up front once, by its key', () =>
    withCache((downloads, cache) =>
      Effect.gen(function* () {
        let made = 0;
        const ensureIt = downloads.ensure({
          file: 'cloudflared-2026.1.0/cloudflared',
          produce: (file) =>
            Effect.sync(() => {
              made++;
              return file;
            }).pipe(
              Effect.flatMap((file) =>
                Effect.promise(() =>
                  import('node:fs/promises').then((fs) =>
                    fs.writeFile(file, 'binary'),
                  ),
                ),
              ),
            ),
        });
        const file = yield* ensureIt;
        yield* ensureIt;
        expect(made).toBe(1);
        expect(file).toBe(join(cache, 'cloudflared-2026.1.0', 'cloudflared'));
        expect(readFileSync(file, 'utf8')).toBe('binary');
      }),
    ));

  it('prunes entries unused for a while, but keeps those in keep and the recent', () =>
    withCache((downloads, cache) =>
      Effect.gen(function* () {
        const make = (key: string) =>
          downloads.ensure({
            file: `tools/${key}`,
            produce: (file) =>
              Effect.promise(() =>
                import('node:fs/promises').then((fs) =>
                  fs.writeFile(file, key),
                ),
              ),
          });
        for (const key of ['old', 'kept', 'recent']) yield* make(key);
        const longAgo = new Date(Date.now() - 10 * 24 * 3600_000);
        for (const key of ['old', 'kept'])
          utimesSync(join(cache, 'tools', key), longAgo, longAgo);
        const removed = yield* downloads.prune({
          olderThan: '7 days',
          keep: ['tools/kept'],
        });
        expect(removed).toEqual(['tools/old']);
        expect(existsSync(join(cache, 'tools', 'old'))).toBe(false);
        expect(existsSync(join(cache, 'tools', 'kept'))).toBe(true);
        expect(existsSync(join(cache, 'tools', 'recent'))).toBe(true);
      }),
    ));
});
