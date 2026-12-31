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

const status = (...links: ReadonlyArray<Connection['link'] | 'Starting'>) => {
  const names = links.map((_, index) => `computer-${index}`);
  return homeStatus(
    {
      data: {
        computers: read({
          computers: names.map((name, index) => ({
            computerId: name,
            name,
            status:
              links[index] === 'Starting'
                ? { _tag: 'Offline' as const, why: 'Opening', isStarting: true }
                : {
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
        links.flatMap((link, index) =>
          link === 'Starting'
            ? []
            : [[`computer-${index}`, { link, seen: null }]],
        ),
      ),
    },
  );
};

it('is named after the one Computer, or all of them, and says how many are online', () => {
  for (const [links, title, tone, line] of [
    [[], 'Connect', 'idle', null],
    [['Online'], 'computer-0', 'ready', 'Online'],
    [['Unreached'], 'computer-0', 'idle', 'Can’t reach it'],
    [['Starting'], 'computer-0', 'busy', 'Starting…'],
    [['Online', 'Online'], 'Computers', 'ready', '2 online'],
    [['Online', 'Unreached'], 'Computers', 'ready', '1 of 2 online'],
    [['Unreached', 'Unreached'], 'Computers', 'idle', '0 of 2 online'],
  ] as const)
    expect(status(...links), `of ${JSON.stringify(links)}`).toEqual({
      title,
      tone,
      line,
    });
});
