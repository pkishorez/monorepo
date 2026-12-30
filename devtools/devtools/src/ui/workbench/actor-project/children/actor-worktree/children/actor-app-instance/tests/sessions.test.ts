import { expect, it } from 'vitest';
import type { KabukiSessionSummary } from '@kestack/devtools-kabuki/devtools';
import { sessionsWithin } from '../shared/index.js';

const PLACE = 'launcher-1.connect.main.shop';

const session = (
  name: string,
  given: Partial<KabukiSessionSummary> = {},
): KabukiSessionSummary => ({
  name,
  app: 'launcher',
  kind: 'Program',
  isOnFakes: false,
  environment: 'computer',
  url: '',
  origin: null,
  connectedAt: 0,
  status: 'Connected',
  leftAt: null,
  ...given,
});

const seen = (...sessions: ReadonlyArray<KabukiSessionSummary>) => ({
  data: {
    sessions: {
      value: {
        _tag: 'Success' as const,
        value: { sessions },
        fetching: false,
        stale: false,
      },
    },
  },
});

it('lists the Kabuki Sessions of this Instance alone, the first to connect first, by the start of its name', () => {
  const all = seen(
    session(`connect-server.${PLACE}`, {
      connectedAt: 2,
      status: 'Reconnecting',
    }),
    session(`launcher.${PLACE}`, { connectedAt: 1 }),
    session('launcher.launcher-2.connect.main.shop'),
    session('calm-otter', { kind: 'Page' }),
  );
  expect(
    sessionsWithin(all, { placeName: PLACE }).map(({ title, caption }) => [
      title,
      caption,
    ]),
  ).toEqual([
    ['launcher', 'Program'],
    ['connect-server', 'Program · Reconnecting…'],
  ]);
  expect(sessionsWithin(all, { placeName: null })).toEqual([]);
});
