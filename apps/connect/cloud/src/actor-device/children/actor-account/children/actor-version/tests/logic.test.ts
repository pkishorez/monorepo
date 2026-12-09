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
  running: { commit: OLD, at: BUILT },
  live: { commit: OLD, at: DEPLOYED },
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
      reload: null,
    });
  });

  it('matches a short commit to the full one Connect Cloud gives', () => {
    expect(
      versionRowsOf(seen({ running: { commit: '5e0c7a9', at: BUILT } }))
        .standing,
    ).toBe('current');
  });

  it('offers a reload when the installed app has a newer build waiting', () => {
    const rows = versionRowsOf(
      seen({ live: { commit: NEW, at: DEPLOYED }, update: 'UpdateReady' }),
    );
    expect(rows.standing).toBe('available');
    expect(rows.reload).toBe('offered');
    expect(rows.live).toEqual({
      hash: 'c41f8b2',
      moment: { verb: 'Deployed', at: Date.parse(DEPLOYED) },
    });
    expect(rows.moment).toEqual({ verb: 'Built', at: Date.parse(BUILT) });
  });

  it('waits for the download when Connect Cloud is ahead of the installed app', () => {
    expect(
      versionRowsOf(seen({ live: { commit: NEW, at: DEPLOYED } })).standing,
    ).toBe('downloading');
  });

  it('offers a plain reload with no installed app to download it', () => {
    expect(
      versionRowsOf(
        seen({ live: { commit: NEW, at: DEPLOYED }, update: 'Unsupported' }),
      ).standing,
    ).toBe('available');
  });

  it('claims nothing it cannot compare, such as a local build', () => {
    expect(
      versionRowsOf(
        seen({
          running: { commit: 'abc1234-dirty', at: BUILT },
          live: { commit: 'local', at: null },
        }),
      ).standing,
    ).toBe('current');
  });

  it('says it could not check while Connect Cloud does not answer', () => {
    expect(versionRowsOf(seen({ live: null })).standing).toBe('unchecked');
  });
});
