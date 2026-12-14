import { describe, expect, it } from 'vitest';
import { versionRowsOf } from '../logic/shared/index.ts';

const OLD = '5e0c7a91d2b34f68a1c9e0f2b3d4a5c6e7f80912';
const NEW = 'c41f8b27e6a90d35b7c2e1f4a6d8b0c3e5f71a29';
const BUILT = '2026-12-09T08:00:00.000Z';
const DEPLOYED = '2026-12-09T08:02:00.000Z';

const seen = (
  overrides: Partial<Parameters<typeof versionRowsOf>[0]> = {},
): Parameters<typeof versionRowsOf>[0] => ({
  _tag: 'Seen',
  running: { id: 'a', commit: OLD, at: BUILT },
  live: { id: 'a', commit: OLD, at: DEPLOYED },
  update: 'Ready',
  ...overrides,
});

describe('versionRowsOf', () => {
  it('says when the build the page runs was deployed, by its short hash', () => {
    expect(versionRowsOf(seen())).toEqual({
      hash: '5e0c7a9',
      moment: { verb: 'Deployed', at: Date.parse(DEPLOYED) },
      live: null,
      standing: 'current',
    });
  });

  it('matches a short commit to the full one Cloud gives', () => {
    expect(
      versionRowsOf(
        seen({ running: { id: null, commit: '5e0c7a9', at: BUILT } }),
      ).standing,
    ).toBe('current');
  });

  it('says a newer build waits for the next start when the installed app has one it did not take', () => {
    const rows = versionRowsOf(
      seen({
        live: { id: 'b', commit: NEW, at: DEPLOYED },
        update: 'UpdateReady',
      }),
    );
    expect(rows.standing).toBe('next');
    expect(rows).not.toHaveProperty('reload');
    expect(rows.live).toEqual({
      hash: 'c41f8b2',
      moment: { verb: 'Deployed', at: Date.parse(DEPLOYED) },
    });
    expect(rows.moment).toEqual({ verb: 'Built', at: Date.parse(BUILT) });
  });

  it('says it is reloading once the installed app takes the newer build', () => {
    expect(
      versionRowsOf(
        seen({
          live: { id: 'b', commit: NEW, at: DEPLOYED },
          update: 'Updating',
        }),
      ).standing,
    ).toBe('reloading');
  });

  it('waits for the download when Cloud is ahead of the installed app', () => {
    expect(
      versionRowsOf(seen({ live: { id: 'b', commit: NEW, at: DEPLOYED } }))
        .standing,
    ).toBe('downloading');
  });

  it('says the newer build opens next time with no installed app to download it', () => {
    expect(
      versionRowsOf(
        seen({
          live: { id: 'b', commit: NEW, at: DEPLOYED },
          update: 'Unsupported',
        }),
      ).standing,
    ).toBe('next');
  });

  it('claims nothing it cannot compare, such as a local build', () => {
    expect(
      versionRowsOf(
        seen({
          running: { id: 'a', commit: 'abc1234-dirty', at: BUILT },
          live: { id: null, commit: 'local', at: null },
        }),
      ).standing,
    ).toBe('current');
  });

  it('is up to date after a deploy that left the app as it was, though its commit is newer', () => {
    expect(
      versionRowsOf(seen({ live: { id: 'a', commit: NEW, at: DEPLOYED } })),
    ).toEqual({
      hash: 'c41f8b2',
      moment: { verb: 'Deployed', at: Date.parse(DEPLOYED) },
      live: null,
      standing: 'current',
    });
  });

  it('compares commits with a Cloud that does not say which app it serves', () => {
    expect(
      versionRowsOf(seen({ live: { id: null, commit: NEW, at: DEPLOYED } }))
        .standing,
    ).toBe('downloading');
  });

  it('says it could not check while Cloud does not answer', () => {
    expect(versionRowsOf(seen({ live: null })).standing).toBe('unchecked');
  });
});
