import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { captureContract } from '@kestack/rpc-toolkit/snapshot';
import { describe, expect, it } from 'vitest';
import type { Contract, Versions } from '../schema.ts';
import { nextVersionsOfAll } from '../versions.ts';

const NAME = 'cloud-server/for-launcher';
const OTHER = 'cloud-server/for-cloud-ui';
const ADDRESS = '/rpc/for-launcher';

const Join = Rpc.make('Join', { success: Schema.String });
const SafeJoin = Rpc.make('SafeJoin', { success: Schema.String });

const join = captureContract(RpcGroup.make(Join));
const both = captureContract(RpcGroup.make(Join, SafeJoin));
const safeJoin = captureContract(RpcGroup.make(SafeJoin));

const FIRST = {
  version: '1.0',
  changes: [],
  breaks: [],
};
const ADDED = {
  version: '1.1',
  changes: ['SafeJoin: a new call'],
  breaks: [],
};

const live: Contract = { address: ADDRESS, calls: join, versions: [FIRST] };

const next = (
  calls: Contract['calls'],
  versions: Versions,
  production: Contract | undefined = live,
) =>
  nextVersionsOfAll(production === undefined ? {} : { [NAME]: production }, {
    [NAME]: { address: ADDRESS, calls, versions },
  })[NAME];

describe('a new version', () => {
  it('is not needed when no call changed', () => {
    expect(next(join, [FIRST])).toEqual([FIRST]);
  });

  it('is a minor for an addition', () => {
    expect(next(both, [FIRST])).toEqual([ADDED, FIRST]);
  });

  it('is a major for a break', () => {
    expect(next(safeJoin, [FIRST])).toEqual([
      {
        version: '2.0',
        changes: ['SafeJoin: a new call'],
        breaks: ['Join: the call was removed'],
      },
      FIRST,
    ]);
  });

  it('is a major when the address changes', () => {
    const moved = { address: '/rpc/v2', calls: join, versions: [FIRST] };
    expect(
      nextVersionsOfAll({ [NAME]: live }, { [NAME]: moved })[NAME]?.[0],
    ).toMatchObject({
      version: '2.0',
      changes: [],
      breaks: ['the address changed from /rpc/for-launcher to /rpc/v2'],
    });
  });

  it('starts at 1.0', () => {
    expect(
      nextVersionsOfAll(
        {},
        { [NAME]: { address: ADDRESS, calls: join, versions: [] } },
      ),
    ).toEqual({ [NAME]: [FIRST] });
  });

  it('counts from production, not from the last one generated', () => {
    const versions = next(safeJoin, [ADDED, FIRST]);
    expect(versions?.map(({ version }) => version)).toEqual(['2.0', '1.0']);
  });

  it('goes away when the change is undone', () => {
    expect(next(join, [ADDED, FIRST])).toEqual([FIRST]);
  });

  it('counts after what others released meanwhile', () => {
    const theirs = {
      ...ADDED,
      changes: ['Rename: a new call'],
    };
    expect(
      next(both, [ADDED, FIRST], {
        address: ADDRESS,
        calls: join,
        versions: [theirs, FIRST],
      }),
    ).toEqual([{ ...ADDED, version: '1.2' }, theirs, FIRST]);
  });

  it('touches only the contract that changed', () => {
    const versions = nextVersionsOfAll(
      { [NAME]: live, [OTHER]: live },
      {
        [NAME]: { address: ADDRESS, calls: safeJoin, versions: [FIRST] },
        [OTHER]: { address: ADDRESS, calls: join, versions: [FIRST] },
      },
    );
    expect(versions[OTHER]).toEqual([FIRST]);
  });
});

describe('what is live', () => {
  it('is put back when it was changed', () => {
    expect(next(join, [{ ...FIRST, version: '3.0' }])).toEqual([FIRST]);
    expect(next(join, [])).toEqual([FIRST]);
  });

  it('cannot disappear from src', () => {
    expect(() => nextVersionsOfAll({ [NAME]: live }, {})).toThrow(
      'gone from src/: cloud-server/for-launcher',
    );
  });
});

describe('when the production tag does not exist yet', () => {
  it('passes while every contract is at its first version', () => {
    expect(nextVersionsOfAll(null, { [NAME]: live })).toEqual({
      [NAME]: [FIRST],
    });
  });

  it('stops once one is past it', () => {
    const here = {
      [NAME]: { address: ADDRESS, calls: both, versions: [ADDED, FIRST] },
    };
    expect(() => nextVersionsOfAll(null, here)).toThrow(
      'Git tag for production was not found',
    );
  });
});
