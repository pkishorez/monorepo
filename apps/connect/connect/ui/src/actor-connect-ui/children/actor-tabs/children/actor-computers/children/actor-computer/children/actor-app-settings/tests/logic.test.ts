import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Connection } from '../../../../../../../../../shared/index.ts';
import { AppSettings } from '../index.ts';

const start = (link: Connection['link'] = 'Online') =>
  Story.start(AppSettings, {
    props: {
      account: {
        id: 'ada',
        email: 'ada@kestack.test',
        name: 'Ada',
        image: null,
      },
      connections: {
        connectServer: 'connect-1',
        computers: { 'ada-mini': { link, seen: null } },
      },
      computer: {
        computerId: 'ada-mini',
        name: 'Ada-Mini',
        status: {
          _tag: 'Online',
          address: 'https://ada-mini.test',
          key: 'one',
        },
        serverSha256: 'connect-1',
        problem: null,
        lastHeardAt: '2026-01-01T00:00:00.000Z',
        apps: [],
      },
      updates: [],
      app: 'habits-local-x7k2',
    },
  });

describe('AppSettings', () => {
  it('asks the Computer to build, and says why when it refuses', () => {
    const s = start();
    const before = s.running.length;
    s.send({ _tag: 'BuildAsked', verb: 'Reload' });
    expect(s.running.length).toBeGreaterThan(before);
    s.send({ _tag: 'BuildAnswered', why: 'It is not here' });
    s.emitted({ _tag: 'Refused', why: 'It is not here' });
  });

  it('asks nothing of a Computer that is away', () => {
    const s = start('Unreached');
    const before = s.running.length;
    s.send({ _tag: 'BuildAsked', verb: 'Reload' });
    s.send({ _tag: 'BuildAsked', verb: 'Stop' });
    expect(s.running).toHaveLength(before);
  });
});
