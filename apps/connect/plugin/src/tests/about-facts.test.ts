import { describe, expect, it } from 'vitest';
import {
  bytesText,
  keptLineOf,
  keptOf,
  pageVersionOf,
} from '../ui/shell/about/facts.ts';

describe('what the About screen says', () => {
  it('writes sizes in the unit a person reads', () => {
    expect(bytesText(0)).toBe('Nothing');
    expect(bytesText(512)).toBe('512 bytes');
    expect(bytesText(1536)).toBe('1.5 KB');
    expect(bytesText(3 * 1024 * 1024)).toBe('3 MB');
    expect(bytesText(42 * 1024 * 1024)).toBe('42 MB');
  });

  it('says where the page is in taking the Version the door serves', () => {
    expect(
      pageVersionOf({ loaded: '1.0.0', update: 'current', served: '1.0.0' }),
    ).toEqual({ _tag: 'Current', version: '1.0.0' });
    expect(
      pageVersionOf({ loaded: '1.0.0', update: 'current', served: '1.1.0' }),
    ).toEqual({ _tag: 'Updating', to: '1.1.0' });
    expect(
      pageVersionOf({ loaded: '1.0.0', update: 'stuck', served: '1.1.0' }),
    ).toEqual({ _tag: 'Waiting', running: '1.0.0', newer: '1.1.0' });
    expect(
      pageVersionOf({ loaded: '1.0.0', update: 'offline', served: '1.1.0' }),
    ).toEqual({ _tag: 'Offline', running: '1.0.0' });
    expect(
      pageVersionOf({ loaded: null, update: null, served: '1.1.0' }),
    ).toEqual({ _tag: 'Current', version: '1.1.0' });
    expect(pageVersionOf({ loaded: null, update: null, served: null })).toEqual(
      { _tag: 'Unknown' },
    );
  });

  it('breaks what is kept down by Computer for this account, and sums the others', () => {
    const kept = keptOf(
      {
        deviceBytes: 10,
        accounts: [
          {
            account: 'ada',
            ownBytes: 100,
            computers: [
              { computer: 'gone', rows: 1, rowBytes: 5, fileBytes: 0 },
              { computer: 'mac', rows: 2, rowBytes: 40, fileBytes: 2048 },
            ],
          },
          {
            account: 'bob',
            ownBytes: 7,
            computers: [{ computer: 'pi', rows: 1, rowBytes: 3, fileBytes: 0 }],
          },
        ],
      },
      'ada',
      [
        {
          id: 'mac',
          name: 'Ada-MacBook',
          online: true,
          broken: false,
          version: '1.0.0',
        },
      ],
    );
    expect(kept.total).toBe(10 + 100 + 5 + 40 + 2048 + 7 + 3);
    expect(
      kept.mine.computers.map(({ name, listed }) => [name, listed]),
    ).toEqual([
      ['Ada-MacBook', true],
      ['gone', false],
    ]);
    expect(keptLineOf(kept.mine.computers[0]!)).toBe('2 rows · 2 KB of files');
    expect(keptLineOf(kept.mine.computers[1]!)).toBe('1 row');
    expect(kept.others).toEqual({ count: 1, bytes: 10 });
  });
});
