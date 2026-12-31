import { expect, it } from 'vitest';
import { computerStatus } from '../computer-status.ts';

const HEARD = Date.parse('2026-01-01T00:00:00.000Z');
const MINUTE = 60 * 1000;

const isStarting = (
  status: { readonly why: string; readonly isStarting?: boolean } | null,
  minutes: number,
) => {
  const said = computerStatus(
    {
      state: 'Running',
      connect: status && {
        server: 'connect-1',
        status: { _tag: 'Offline', ...status },
      },
      lastHeardAt: new Date(HEARD).toISOString(),
    },
    HEARD + minutes * MINUTE,
  );
  return said._tag === 'Offline' && said.isStarting;
};

it('is starting while it says so, and no longer once it went quiet', () => {
  const opening = { why: 'It is opening its way', isStarting: true };
  for (const [status, minutes, expected] of [
    [opening, 1, true],
    [opening, 4, false],
    [null, 1, true],
    [null, 4, false],
    [{ why: 'The tunnel broke' }, 1, false],
  ] as const)
    expect(
      isStarting(status, minutes),
      `${JSON.stringify(status)} after ${minutes} minutes`,
    ).toBe(expected);
});
