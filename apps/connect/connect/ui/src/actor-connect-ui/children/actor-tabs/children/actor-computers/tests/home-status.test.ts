import { expect, it } from 'vitest';
import type { Connection } from '../../../../../shared/index.ts';
import { homeStatus } from '../shared/index.ts';

const read = <A>(value: A) => ({
  value: {
    _tag: 'Success' as const,
    value,
    fetching: false,
    stale: false,
    paused: false,
    hasOlder: false,
    loadingOlder: false,
    at: 0,
  },
});

const line = (...links: ReadonlyArray<Connection['link']>) => {
  const names = links.map((_, index) => `computer-${index}`);
  return homeStatus(
    {
      data: {
        computers: read({
          computers: names.map((name) => ({
            computerId: name,
            name,
            status: {
              _tag: 'Online' as const,
              address: 'https://one.test',
              key: 'one',
            },
            serverSha256: 'connect-1',
            problem: null,
            lastHeardAt: '2026-01-01T00:00:00.000Z',
            apps: [],
          })),
        }),
        apps: read({ now: [], afterUpdate: [] }),
      },
    },
    {
      connectServer: 'connect-1',
      computers: Object.fromEntries(
        links.map((link, index) => [`computer-${index}`, { link, seen: null }]),
      ),
    },
    null,
  );
};

it('says under Connect how many Computers are connected', () => {
  for (const [links, tone, said] of [
    [['Online'], 'ready', '1 Computer connected'],
    [['Online', 'Online'], 'ready', '2 Computers connected'],
    [['Online', 'Unreached'], 'ready', '1 of 2 Computers connected'],
    [['Connecting', 'Unreached'], 'busy', 'Connecting…'],
    [['Unreached'], 'idle', 'No Computer connected'],
    [[], 'idle', 'No Computer yet'],
  ] as const)
    expect(line(...links), `of ${JSON.stringify(links)}`).toEqual({
      tone,
      line: said,
    });
});
