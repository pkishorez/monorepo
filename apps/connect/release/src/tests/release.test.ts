import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { captureContract } from '@kestack/rpc-toolkit/snapshot';
import { afterEach, describe, expect, it } from 'vitest';
import { check } from '../check.ts';
import { releasesOf } from '../compare.ts';
import { type Contract, latestOf } from '../contracts.ts';
import { readLive } from '../live.ts';

const Latest = Rpc.make('Latest', { success: Schema.String });
const Join = Rpc.make('Join', { success: Schema.String });
const Changed = Rpc.make('Latest', { success: Schema.Finite });

const NAME = 'cloud/for-launcher';
const OTHER = 'cloud/for-connect-ui';
const note = { why: 'A reason', date: '2026-12-18' };

const calls = {
  latest: captureContract(RpcGroup.make(Latest)),
  added: captureContract(RpcGroup.make(Latest, Join)),
  broken: captureContract(RpcGroup.make(Changed)),
};

const released = (
  live: Contract | undefined,
  to: Contract['calls'],
): Contract => {
  const contract = { calls: to, releases: live?.releases ?? [] };
  const known = live && latestOf({ [NAME]: live })[NAME];
  return { calls: to, releases: releasesOf(known, contract, note) };
};

const first = released(undefined, calls.latest);
const live = latestOf({ [NAME]: first });
const versions = ({ releases }: Contract) =>
  releases.map(({ version }) => version);

describe('the next version', () => {
  it('starts at 1.0', () => {
    expect(versions(first)).toEqual(['1.0']);
  });

  it('is a minor for an addition', () => {
    expect(versions(released(first, calls.added))).toEqual(['1.0', '1.1']);
  });

  it('is a major for a break', () => {
    const added = released(first, calls.added);
    expect(versions(released(added, calls.broken))).toEqual([
      '1.0',
      '1.1',
      '2.0',
    ]);
  });

  it('is the same when no call changed', () => {
    expect(released(first, calls.latest)).toEqual(first);
  });

  it('counts from production, however often it is written', () => {
    const once = released(first, calls.added);
    const again = releasesOf(
      live[NAME],
      { calls: calls.broken, releases: once.releases },
      note,
    );
    expect(again.map(({ version }) => version)).toEqual(['1.0', '2.0']);
  });

  it('says what changed', () => {
    expect(released(first, calls.added).releases.at(-1)?.changes).toEqual([
      expect.stringMatching(/^addition: Join: /),
    ]);
  });
});

describe('the check', () => {
  it('passes what the command wrote', () => {
    for (const to of Object.values(calls))
      expect(check(live, { [NAME]: released(first, to) })).toEqual([]);
  });

  it('passes before anything is live', () => {
    expect(check(null, { [NAME]: first })).toEqual([]);
    expect(check({}, { [NAME]: first })).toEqual([]);
  });

  it('refuses when production is away and something is past its first version', () => {
    const here = { [NAME]: released(first, calls.added), [OTHER]: first };
    expect(check(null, here)).toEqual([
      'Production could not be reached, so nothing was checked',
    ]);
  });

  it('refuses a change with no release', () => {
    const here = { [NAME]: { ...first, calls: calls.added } };
    expect(check(live, here)).toEqual([expect.stringContaining('Run pnpm')]);
    expect(check(null, here)).toEqual([expect.stringContaining('Run pnpm')]);
  });

  it('refuses a version written by hand', () => {
    const { releases } = released(first, calls.broken);
    const quieter = releases.with(-1, { ...releases.at(-1)!, version: '1.1' });
    const here = { [NAME]: { calls: calls.broken, releases: quieter } };
    expect(check(live, here)).toEqual([expect.stringContaining('Run pnpm')]);
  });

  it('refuses to lose what is live', () => {
    const here = { [NAME]: { ...first, releases: [] } };
    expect(check(live, here)).toEqual([expect.stringContaining('1.0 is live')]);
    expect(check(live, {})).toEqual([expect.stringContaining('gone')]);
  });

  it('leaves one contract alone when another breaks', () => {
    const both = latestOf({ [NAME]: first, [OTHER]: first });
    const here = { [NAME]: released(first, calls.broken), [OTHER]: first };
    expect(check(both, here)).toEqual([]);
    expect(latestOf(here)[OTHER]?.version).toBe('1.0');
  });
});

describe('what is live', () => {
  const server = createServer();
  afterEach(() => void server.close());

  const serve = async (status: number, body: string) => {
    server.removeAllListeners('request');
    server.on('request', (_, response) => response.writeHead(status).end(body));
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  };

  it('is read from the file Cloud serves', async () => {
    expect(await readLive(await serve(200, JSON.stringify(live)))).toEqual(
      live,
    );
  });

  it('is unknown when Cloud does not answer', async () => {
    expect(await readLive(await serve(522, 'error'))).toBeNull();
  });

  it('fails when Cloud answers something else', async () => {
    const url = await serve(200, '{"cloud/for-launcher":1}');
    await expect(readLive(url)).rejects.toThrow();
  });
});
