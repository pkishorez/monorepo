import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { minCliFor, VersionLog, versionLogFromReleaseLog } from '../index.js';

const HASH = 'a'.repeat(64);

const version = {
  hash: HASH,
  line: 'The first sample Plugin',
  minCli: '0.0.6',
  about: 'Says back what it is told.',
  mcp: true,
};

const decodeLog = Schema.decodeUnknownSync(VersionLog);

describe('the Version Log', () => {
  it('reads the Plugin and its Versions, the latest last', () => {
    const log = decodeLog({
      name: 'sample',
      enabledByDefault: false,
      versions: [version, { ...version, hash: 'b'.repeat(64) }],
    });
    expect(log.versions.at(-1)?.hash).toBe('b'.repeat(64));
  });

  it('refuses a log with no Version, or a Version it cannot trust', () => {
    const log = {
      name: 'sample',
      enabledByDefault: false,
      versions: [version],
    };
    for (const wrong of [
      { ...log, versions: [] },
      { ...log, name: 'Sample' },
      { ...log, versions: [{ ...version, hash: 'nope' }] },
      { ...log, versions: [{ ...version, minCli: '1.2' }] },
      { ...log, versions: [{ ...version, minCli: 'latest' }] },
      { ...log, versions: [{ ...version, line: '   ' }] },
      { ...log, versions: [{ ...version, about: '' }] },
      { ...log, versions: [{ hash: HASH, line: 'old shape' }] },
      [{ hash: HASH, line: 'old shape' }],
    ])
      expect(() => decodeLog(wrong)).toThrow();
  });

  it('takes a prerelease Minimum CLI', () => {
    expect(
      decodeLog({
        name: 'sample',
        enabledByDefault: true,
        versions: [{ ...version, minCli: '0.13.0-next.1' }],
      }).versions[0].minCli,
    ).toBe('0.13.0-next.1');
  });

  it('reads an old releases.json into Versions, keeping every hash', () => {
    const { minCli, ...rest } = version;
    const old = JSON.stringify({
      name: 'sample',
      enabledByDefault: true,
      releases: [
        { ...rest, minConnect: minCli },
        { ...rest, hash: 'b'.repeat(64), minConnect: '0.0.7' },
      ],
    });
    expect(versionLogFromReleaseLog(old)).toEqual({
      name: 'sample',
      enabledByDefault: true,
      versions: [
        version,
        { ...version, hash: 'b'.repeat(64), minCli: '0.0.7' },
      ],
    });
  });
});

describe('a new Version’s Minimum CLI', () => {
  const log = (minCli: string) =>
    decodeLog({
      name: 'sample',
      enabledByDefault: false,
      versions: [{ ...version, minCli }],
    });

  it('is the CLI’s own version for a Plugin’s first Version', () => {
    expect(minCliFor({ log: null, asked: null, cli: '0.0.6' })).toEqual({
      minCli: '0.0.6',
    });
  });

  it('carries over from the Version before it', () => {
    expect(minCliFor({ log: log('0.0.4'), asked: null, cli: '0.0.6' })).toEqual(
      { minCli: '0.0.4' },
    );
  });

  it('rises to --min-cli, up to the CLI’s own version', () => {
    expect(
      minCliFor({ log: log('0.0.4'), asked: '0.0.6', cli: '0.0.6' }),
    ).toEqual({ minCli: '0.0.6' });
    expect(minCliFor({ log: null, asked: '0.0.5', cli: '0.0.6' })).toEqual({
      minCli: '0.0.5',
    });
  });

  it('refuses one newer than the CLI, lower than before, or not a version', () => {
    for (const given of [
      { log: log('0.0.4'), asked: '0.1.0', cli: '0.0.6' },
      { log: null, asked: '0.0.7', cli: '0.0.6' },
      { log: log('0.0.4'), asked: '0.0.3', cli: '0.0.6' },
      { log: null, asked: 'next', cli: '0.0.6' },
      { log: log('0.0.4'), asked: '0.0.6-next.1', cli: '0.0.5' },
    ])
      expect(minCliFor(given)).toHaveProperty('refused');
  });
});
