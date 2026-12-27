import { describe, expect, it } from 'vitest';
import { nextNumbers } from '../numbers.ts';
import type { Contracts } from '../schema.ts';

const at = (revisions: Readonly<Record<string, number>>): Contracts =>
  Object.fromEntries(
    Object.entries(revisions).map(([name, revision]) => [
      name,
      {
        address: '/rpc',
        calls: {},
        deprecated: {},
        revisions: [{ revision, calls: [], deprecated: [], changes: {} }],
      },
    ]),
  );

const both = (server: number, ui: number) => ({
  'connect-server/for-app-server': server,
  'connect-ui/for-app-ui': ui,
});

const first = { connect: 1, ...both(1, 1) };

describe('the Connect number', () => {
  it('starts at 1', () => {
    expect(nextNumbers([], at(both(1, 1)))).toEqual([first]);
  });

  it('goes up by one when what Apps may call changed, however much', () => {
    expect(nextNumbers([first], at(both(2, 2)))).toEqual([
      { connect: 2, ...both(2, 2) },
      first,
    ]);
  });

  it('stays when only another contract changed', () => {
    expect(
      nextNumbers(
        [first],
        at({ ...both(1, 1), 'cloud-server/for-launcher': 7 }),
      ),
    ).toEqual([first]);
  });
});
