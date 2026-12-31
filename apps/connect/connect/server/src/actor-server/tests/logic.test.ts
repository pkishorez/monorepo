import { Effect, Redacted } from 'effect';
import { describe, expect, it } from 'vitest';
import { checkAbout } from '@kestack/connect-contracts/compatibility';
import { Story } from '@kestack/kabuki/fake';
import type {
  ExploreOptions,
  Steps,
  StoryRecord,
} from '@kestack/kabuki/fake/types';
import { Server } from '../index.ts';
import { isCheckingIn, checkInWait } from '../shared/index.ts';

const mounted = {
  input: {
    computerId: 'ada-macbook',
    sha256: 'connect',
    connect: 'http://127.0.0.1:4000',
    pace: { again: 50, longest: 1_000 },
  },
};

const about = (name: string, revision = 2) =>
  checkAbout(1)({
    name,
    description: 'One it met',
    revision,
    minRevision: 1,
  });

const cloud = about('Cloud');
const launcher = about('Launcher');
const olderCloud = about('Cloud', 0);

const said = (status: object) => JSON.stringify(status);

const ADDRESS = 'https://fake-1.trycloudflare.com';
const ANOTHER = 'https://fake-2.trycloudflare.com';
const BROKE = 'cloudflared could not reach Cloudflare';
const STOPPED = 'This computer was stopped.';

const TODOS = {
  id: 'todos',
  state: 'Running' as const,
  from: {
    _tag: 'Release' as const,
    server: { url: 'https://connect.test/server.mjs', sha256: 'b' },
  },
};
const OPENING = said({
  _tag: 'Offline',
  why: 'It is opening its way to the internet',
  isStarting: true,
});
const ONLINE = said({ _tag: 'Online', address: ADDRESS });
const MINUTE = 60 * 1000;

const MINI_KEY = 'the-key-of-mini';

const MINI = {
  computerId: 'mini',
  name: 'Ada-Mini',
  apps: ['todos'],
  status: {
    _tag: 'Online',
    address: 'https://mini.test',
    key: Redacted.make(MINI_KEY),
  },
} as const;

const story = (play: (s: Steps<typeof Server>) => void) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(Server, mounted), play)),
  );

const met = (s: Steps<typeof Server>) =>
  s
    .resolve('cloud', { _tag: 'CloudReached', part: cloud })
    .resolve('launcher', { _tag: 'LauncherReached', part: launcher });

const workersOf = (s: Steps<typeof Server>) =>
  s.running.map(({ name, ...rest }) =>
    'key' in rest && rest.key !== undefined ? `${name} ${rest.key}` : name,
  );

describe('Starting', () => {
  it('meets Cloud and the Launcher, then opens the tunnel', () =>
    story((s) => {
      expect(workersOf(s)).toEqual(['cloud 0', 'launcher 0']);
      met(s);
      expect(s.state).toEqual({ _tag: 'Connecting', tries: 0, why: null });
      expect(workersOf(s)).toEqual(['tunnel 0', `checkIn ${OPENING}#0`]);
    }));

  it('runs the Apps it ran last before it met Cloud', () =>
    story((s) => {
      expect(s.children.apps).toMatchObject({ props: { wanted: null } });
    }));

  it('meets Cloud again, ever more slowly, while it is away', () =>
    story((s) => {
      s.resolve('cloud', { _tag: 'CloudNotReached' }).resolve('cloud', {
        _tag: 'CloudNotReached',
      });
      expect(s.state).toEqual({ _tag: 'Starting' });
      expect(s.model.tries.cloud).toBe(2);
      s.expectRunning('cloud', '2');
    }));

  it('meets the Launcher again while it is away', () =>
    story((s) => {
      s.resolve('launcher', { _tag: 'LauncherNotReached' });
      expect(s.model.tries.launcher).toBe(1);
      s.expectRunning('launcher', '1');
    }));
});

describe('Outdated', () => {
  it('needs a newer Cloud: tells Cloud why, and asks the Launcher to check', () =>
    story((s) => {
      s.resolve('cloud', { _tag: 'CloudReached', part: olderCloud }).resolve(
        'launcher',
        { _tag: 'LauncherReached', part: launcher },
      );
      expect(s.state._tag).toBe('Outdated');
      const why = s.state._tag === 'Outdated' ? s.state.why : '';
      expect(why).toContain('Cloud must be updated');
      expect(workersOf(s)).toEqual([
        `checkIn ${said({ _tag: 'Offline', why })}#0`,
        'check Outdated#0#0',
      ]);
      s.resolve('check', { _tag: 'CheckFailed' }).expectRunning(
        'check',
        'Outdated#0#1',
      );
      s.resolve('check', { _tag: 'CheckedWithCloud' });
      expect(s.model.tries.check).toBe(0);
    }));
});

describe('Connecting', () => {
  it('tries the tunnel again, and tells Cloud why it is offline', () =>
    story((s) => {
      met(s).resolve('tunnel', { _tag: 'TunnelFailed', why: BROKE });
      expect(s.state).toEqual({ _tag: 'Connecting', tries: 1, why: BROKE });
      expect(workersOf(s)).toEqual([
        'tunnel 1',
        `checkIn ${said({ _tag: 'Offline', why: BROKE })}#0`,
      ]);
    }));
});

describe('Online', () => {
  it('checks in with its address at once, then every five minutes', () =>
    story((s) => {
      met(s).resolve('tunnel', { _tag: 'TunnelOpened', address: ADDRESS });
      expect(s.state).toEqual({ _tag: 'Online', address: ADDRESS });
      s.expectRunning('checkIn', `${ONLINE}#0`);
      expect(checkInWait(s)).toBe(0);
      s.resolve('checkIn', {
        _tag: 'CheckedIn',
        told: ONLINE,
        wanted: [],
        computers: [],
      });
      s.expectRunning('checkIn', `${ONLINE}#1`);
      expect(checkInWait(s)).toBe(5 * MINUTE);
    }));

  it('checks in again, ever more slowly, while Cloud is away', () =>
    story((s) => {
      met(s)
        .resolve('checkIn', { _tag: 'NotCheckedIn' })
        .resolve('checkIn', { _tag: 'NotCheckedIn' });
      expect(checkInWait(s)).toBe(100);
      s.send({ _tag: 'CheckAsked' });
      expect(checkInWait(s)).toBe(0);
    }));

  it('hears of the others at once when asked, and asks only once at a time', () =>
    story((s) => {
      met(s).resolve('checkIn', {
        _tag: 'CheckedIn',
        told: OPENING,
        wanted: [],
        computers: [MINI],
      });
      expect(s.children.assistant).toMatchObject({
        props: { computers: [{ name: 'Ada-Mini', isHere: false }] },
      });
      s.send({ _tag: 'CheckInAsked' });
      expect(isCheckingIn(s.model)).toBe(true);
      const { number } = s.model.checkIn;
      s.send({ _tag: 'CheckInAsked' });
      expect(s.model.checkIn.number).toBe(number);
      s.resolve('checkIn', { _tag: 'NotCheckedIn' });
      expect(isCheckingIn(s.model)).toBe(false);
    }));

  it('never shows the key of another Computer', () =>
    story((s) => {
      met(s).resolve('checkIn', {
        _tag: 'CheckedIn',
        told: OPENING,
        wanted: [],
        computers: [MINI],
      });
      expect(JSON.stringify(s.model)).not.toContain(MINI_KEY);
    }));

  it('passes a check it is asked for on to the Launcher, until it is heard', () =>
    story((s) => {
      met(s)
        .resolve('tunnel', { _tag: 'TunnelOpened', address: ADDRESS })
        .send({ _tag: 'CheckAsked' });
      s.expectRunning('check', 'Asked#1#0');
      s.resolve('check', { _tag: 'CheckFailed' });
      s.expectRunning('check', 'Asked#1#1');
    }));

  it('gives its Apps what Cloud wants on this Computer', () =>
    story((s) => {
      met(s).resolve('checkIn', {
        _tag: 'CheckedIn',
        told: OPENING,
        wanted: [TODOS],
        computers: [],
      });
      expect(s.children.apps).toMatchObject({ props: { wanted: [TODOS] } });
    }));

  it('keeps the Apps it runs when another Connect is to run here, and asks the Launcher for it', () =>
    story((s) => {
      met(s)
        .resolve('checkIn', {
          _tag: 'CheckedIn',
          told: OPENING,
          wanted: [TODOS],
          computers: [],
        })
        .resolve('checkIn', { _tag: 'UpdateAsked', told: OPENING });
      expect(s.children.apps).toMatchObject({ props: { wanted: [TODOS] } });
      s.expectRunning('check', 'Asked#1#0');
      expect(checkInWait(s)).toBe(5 * MINUTE);
    }));

  it('connects again when the tunnel closes', () =>
    story((s) => {
      met(s)
        .resolve('tunnel', { _tag: 'TunnelOpened', address: ADDRESS })
        .resolve('tunnel', { _tag: 'TunnelClosed', why: BROKE });
      expect(s.state).toEqual({ _tag: 'Connecting', tries: 1, why: BROKE });
      s.expectRunning('tunnel', '1');
    }));

  it('keeps the Apps running through it all, as Cloud knows the Computer', () =>
    story((s) => {
      met(s);
      const apps = {
        input: {
          connect: 'http://127.0.0.1:4000',
          pace: mounted.input.pace,
        },
      };
      expect(s.children.apps).toMatchObject(apps);
      s.resolve('tunnel', { _tag: 'TunnelOpened', address: ADDRESS });
      expect(s.children.apps).toMatchObject(apps);
    }));
});

describe('Stopping', () => {
  it('stops its Apps when Cloud says so, and asks the Launcher to check with Cloud', () =>
    story((s) => {
      met(s)
        .resolve('tunnel', { _tag: 'TunnelOpened', address: ADDRESS })
        .resolve('checkIn', { _tag: 'StopAsked', why: STOPPED });
      expect(s.state).toEqual({ _tag: 'Stopping', why: STOPPED });
      expect(workersOf(s)).toEqual([
        `checkIn ${said({ _tag: 'Offline', why: STOPPED })}#1`,
        'check Stopping#0#0',
      ]);
      expect(checkInWait(s)).toBe(MINUTE);
      expect(s.children.apps).toBeUndefined();
      s.resolve('check', { _tag: 'CheckedWithCloud' });
    }));

  it('comes back when it was started again before the Launcher ended it', () =>
    story((s) => {
      met(s)
        .resolve('checkIn', { _tag: 'StopAsked', why: STOPPED })
        .resolve('checkIn', {
          _tag: 'CheckedIn',
          told: '',
          wanted: [TODOS],
          computers: [],
        });
      expect(s.state._tag).toBe('Connecting');
      expect(s.children.apps).toMatchObject({ props: { wanted: [TODOS] } });
      expect(checkInWait(s)).toBe(0);
    }));
});

type Explore = ExploreOptions<typeof Server>;

const keyOf = (key: string | undefined) => key ?? '';

const workers = {
  cloud: [
    { _tag: 'CloudReached', part: cloud },
    { _tag: 'CloudReached', part: olderCloud },
    { _tag: 'CloudNotReached' },
  ],
  launcher: [
    { _tag: 'LauncherReached', part: launcher },
    { _tag: 'LauncherNotReached' },
  ],
  tunnel: [
    { _tag: 'TunnelOpened', address: ADDRESS },
    { _tag: 'TunnelOpened', address: ANOTHER },
    { _tag: 'TunnelFailed', why: BROKE },
    { _tag: 'TunnelClosed', why: BROKE },
  ],
  checkIn: (key: string | undefined) => [
    {
      _tag: 'CheckedIn',
      told: keyOf(key).slice(0, keyOf(key).lastIndexOf('#')),
      wanted: [TODOS],
      computers: [],
    },
    {
      _tag: 'UpdateAsked',
      told: keyOf(key).slice(0, keyOf(key).lastIndexOf('#')),
    },
    { _tag: 'NotCheckedIn' },
    { _tag: 'StopAsked', why: STOPPED },
  ],
  check: [{ _tag: 'CheckedWithCloud' }, { _tag: 'CheckFailed' }],
} satisfies Explore['workers'];

const metBoth = ({ state, model }: StoryRecord<typeof Server>) => {
  if (state._tag === 'Starting') return;
  const parts = [model.cloud, model.launcher];
  expect(parts).not.toContain(null);
  const fit = parts.every((part) => part?.compatibility === 'compatible');
  if (state._tag === 'Outdated') expect(fit).toBe(false);
  if (state._tag === 'Connecting' || state._tag === 'Online')
    expect(fit).toBe(true);
};

const inOrder: Explore['transition'] = ({ before, message, after }) => {
  if (after.state._tag === 'Stopping' && before.state._tag !== 'Stopping')
    expect(message._tag).toBe('StopAsked');
  if (before.state._tag === 'Outdated')
    expect(['Outdated', 'Stopping']).toContain(after.state._tag);
  if (before.state._tag === 'Stopping' && after.state._tag !== 'Stopping')
    expect(['CheckedIn', 'UpdateAsked']).toContain(message._tag);
  if (after.state._tag === 'Online' && before.state._tag !== 'Online')
    expect(message).toEqual({
      _tag: 'TunnelOpened',
      address: after.state.address,
    });
  if (before.state._tag === 'Connecting' && after.state._tag === 'Connecting')
    expect(after.state.tries).toBeGreaterThanOrEqual(before.state.tries);
};

describe('in any order', () => {
  it('keeps its rules in every Story of seven steps: never closed, as each failed try counts up to key the next Worker', () => {
    const explored = Story.explore(Server, mounted, {
      messages: [],
      workers,
      invariant: metBoth,
      transition: inOrder,
      depth: 7,
    });
    expect(explored).toEqual({ states: 4669, closed: false });
  }, 30_000);

  it('keeps its rules in generated Stories, whatever each Message holds', () =>
    Effect.runPromise(
      Story.check(Server, mounted, {
        workers,
        invariant: metBoth,
        transition: inOrder,
        runs: 300,
      }),
    ));
});
