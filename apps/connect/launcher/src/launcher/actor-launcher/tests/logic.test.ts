import { Arbitrary, Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type {
  ExploreOptions,
  Steps,
  StoryRecord,
} from '@kestack/kabuki/fake/types';
import { Launcher, launcherStatus } from '../index.ts';

const pace = { check: 3_600_000, again: 50, restart: 200 };

const mounted = {
  input: {
    name: 'MacBook',
    version: '1.0.0',
    environment: 'test',
    cloud: 'https://connect.test',
    launcher: 'http://127.0.0.1:1',
    key: 'the-key',
    pace,
  },
};

const releaseOf = (sha256: string) => ({
  url: `https://connect.test/files/${sha256}.mjs`,
  sha256,
});

const downloadedOf = (sha256: string) => ({
  ...releaseOf(sha256),
  file: `connect-server-${sha256}`,
});

const first = releaseOf('aaaa');
const newer = releaseOf('bbbb');
const ada = { id: 'ada-sign-in', userId: 'ada', email: 'ada@kestack.test' };
const DAMAGED = 'The download of Connect arrived damaged';
const OUTDATED = 'Launcher must be updated';
const REMOVED = 'This computer was removed.';

type Launching = Steps<typeof Launcher>;

const story = (play: (s: Launching) => void) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(Launcher, mounted), play)),
  );

const recovered = (
  s: Launching,
  { signedIn = true, installed = true, asked = 'Run' as 'Run' | 'Stop' } = {},
) =>
  s.resolve('recover', {
    _tag: 'Recovered',
    computerId: signedIn ? 'ada-macbook' : null,
    asked,
    downloaded: installed ? downloadedOf('aaaa') : null,
    signIn: signedIn ? ada : null,
  });

const connectsOf = (s: Launching) =>
  (s.children.connect ?? []).map(({ key, input }) => `${key} ${input.file}`);

const namesOf = (s: Launching) => s.running.map(({ name }) => name);

describe('in every State', () => {
  it('keeps where Connect offers its tools, until this computer signs out', () =>
    story((s) => {
      const tools = { url: 'http://127.0.0.1:4000/mcp', key: 'tools' };
      recovered(s);
      s.expectRunning('saveTools', 'null').send({
        _tag: 'ToolsOffered',
        tools,
      });
      s.expectRunning('saveTools', JSON.stringify(tools));
      s.send({ _tag: 'SignOutAsked', why: REMOVED });
      s.expectRunning('saveTools', 'null');
    }));
});

describe('Recovering', () => {
  it('starts signed out when nobody signed in on the computer', () =>
    story((s) => {
      expect(s.state).toEqual({ _tag: 'Recovering', why: null });
      recovered(s, { signedIn: false });
      expect(s.state).toEqual({ _tag: 'SignedOut', why: null });
      expect(namesOf(s)).toEqual(['save', 'saveTools', 'look']);
      expect(connectsOf(s)).toEqual([]);
    }));

  it('starts the last Connect it installed at once, before it asks Cloud', () =>
    story((s) => {
      recovered(s);
      expect(s.state).toEqual({ _tag: 'SignedIn', signIn: ada });
      expect(connectsOf(s)).toEqual(['aaaa connect-server-aaaa']);
      expect(s.children.connect?.[0]?.input).toMatchObject({
        launcher: 'http://127.0.0.1:1',
        key: 'the-key',
        file: 'connect-server-aaaa',
      });
      expect([...namesOf(s)].sort()).toEqual([
        'checkIn',
        'keep',
        'look',
        'save',
        'saveTools',
      ]);
    }));
});

describe('SignedIn', () => {
  it('downloads the Connect Cloud expects before the old one stops', () =>
    story((s) => {
      recovered(s).resolve('checkIn', {
        _tag: 'RunAsked',
        release: newer,
        told: null,
      });
      s.expectRunning('download', 'bbbb#0');
      expect(connectsOf(s)).toEqual(['aaaa connect-server-aaaa']);
      s.resolve('download', {
        _tag: 'Downloaded',
        downloaded: downloadedOf('bbbb'),
      });
      expect(connectsOf(s)).toEqual(['bbbb connect-server-bbbb']);
      expect(namesOf(s)).not.toContain('download');
    }));

  it('keeps the old Connect when a download fails, and tells Cloud why', () =>
    story((s) => {
      recovered(s)
        .resolve('checkIn', {
          _tag: 'RunAsked',
          release: newer,
          told: null,
        })
        .resolve('download', { _tag: 'DownloadFailed', why: DAMAGED });
      expect(connectsOf(s)).toEqual(['aaaa connect-server-aaaa']);
      expect(s.model.downloadFailed).toBe(DAMAGED);
      s.expectRunning('checkIn', '1');
      s.expectRunning('tellProblem', DAMAGED);
      s.expectRunning('download', 'bbbb#1');
    }));

  it('checks in again, a little later, while Cloud is away', () =>
    story((s) => {
      recovered(s).resolve('checkIn', { _tag: 'CloudNotReached' });
      expect(s.model.checkIn).toEqual({ number: 1, after: pace.again });
      expect(connectsOf(s)).toEqual(['aaaa connect-server-aaaa']);
    }));

  it('checks in at once when Connect asks it to', () =>
    story((s) => {
      recovered(s).send({ _tag: 'CheckAsked' });
      expect(s.model.checkIn).toEqual({ number: 1, after: 0 });
      s.expectRunning('checkIn', '1');
    }));

  it('keeps what its Connect last said', () =>
    story((s) => {
      const status = { status: 'Running', why: null };
      recovered(s).childEmit('connect', 'aaaa', { _tag: 'Changed', status });
      expect(s.model.connect).toEqual(status);
      expect(launcherStatus(s)).toEqual(status);
    }));

  it('never puts off its next check while Connect keeps crashing', () =>
    story((s) => {
      const crashing = (why: string | null) =>
        s.childEmit('connect', 'aaaa', {
          _tag: 'Changed',
          status: { status: 'Running', why },
        });
      recovered(s).resolve('checkIn', {
        _tag: 'RunAsked',
        release: first,
        told: null,
      });
      const [check] = s.running.filter(({ name }) => name === 'checkIn');
      for (const why of ['it broke', null, 'it broke']) {
        crashing(why);
        expect(s.running.filter(({ name }) => name === 'checkIn')).toEqual([
          check,
        ]);
      }
      s.expectRunning('tellProblem', 'it broke');
    }));

  it('looks for a new sign-in again when looking fails', () =>
    story((s) => {
      recovered(s).resolve('look', { _tag: 'LookFailed' });
      s.expectRunning('look', '1');
    }));
});

describe('a Launcher that is too old', () => {
  it('keeps the old Connect running, and says why', () =>
    story((s) => {
      recovered(s).resolve('checkIn', {
        _tag: 'LauncherOutdated',
        why: OUTDATED,
        told: null,
      });
      expect(s.state._tag).toBe('SignedIn');
      expect(connectsOf(s)).toEqual(['aaaa connect-server-aaaa']);
      expect(launcherStatus(s)?.why).toBe(OUTDATED);
      s.expectRunning('checkIn', '1');
      s.expectRunning('tellProblem', OUTDATED);
    }));

  it('says nothing more once Cloud asks for a Connect that fits', () =>
    story((s) => {
      recovered(s)
        .resolve('checkIn', {
          _tag: 'LauncherOutdated',
          why: OUTDATED,
          told: null,
        })
        .resolve('checkIn', { _tag: 'RunAsked', release: first, told: null });
      expect(launcherStatus(s)?.why).toBeNull();
    }));
});

describe('stopped by its User', () => {
  it('stops Connect, stays signed in, and asks again within a minute', () =>
    story((s) => {
      recovered(s).resolve('checkIn', { _tag: 'StopAsked', told: null });
      expect(s.state).toEqual({ _tag: 'SignedIn', signIn: ada });
      expect(connectsOf(s)).toEqual([]);
      s.expectRunning('keep', 'Stop:aaaa');
      expect(s.model.checkIn).toEqual({ number: 1, after: pace.again });
      expect(launcherStatus(s)?.status).toContain('Stopped');
    }));

  it('stays stopped when the computer starts again, without asking Cloud', () =>
    story((s) => {
      recovered(s, { asked: 'Stop' });
      expect(connectsOf(s)).toEqual([]);
      s.resolve('checkIn', { _tag: 'CloudNotReached' });
      expect(connectsOf(s)).toEqual([]);
    }));

  it('runs the same Connect again when it is started', () =>
    story((s) => {
      recovered(s, { asked: 'Stop' }).resolve('checkIn', {
        _tag: 'RunAsked',
        release: first,
        told: null,
      });
      expect(connectsOf(s)).toEqual(['aaaa connect-server-aaaa']);
      s.expectRunning('keep', 'Run:aaaa');
      expect(namesOf(s)).not.toContain('download');
    }));
});

describe('SigningOut', () => {
  it('signs the computer out and stops Connect when it was removed', () =>
    story((s) => {
      recovered(s).resolve('checkIn', { _tag: 'SignOutAsked', why: REMOVED });
      expect(s.state).toEqual({ _tag: 'SigningOut', why: REMOVED });
      expect(connectsOf(s)).toEqual([]);
      expect(namesOf(s)).not.toContain('keep');
      s.resolve('signOut', { _tag: 'SignOutFailed' }).expectRunning(
        'signOut',
        '1',
      );
      s.resolve('signOut', { _tag: 'SignedOutHere' });
      expect(s.state).toEqual({ _tag: 'SignedOut', why: REMOVED });
    }));
});

describe('a new sign-in', () => {
  it('starts Connect anew', () =>
    story((s) => {
      recovered(s).resolve('look', { _tag: 'SignInChanged' });
      expect(s.state).toEqual({
        _tag: 'Recovering',
        why: 'This computer was signed out.',
      });
      expect(connectsOf(s)).toEqual([]);
      recovered(s);
      expect(connectsOf(s)).toEqual(['aaaa connect-server-aaaa']);
    }));
});

describe('in any order', () => {
  type Explore = ExploreOptions<typeof Launcher>;

  const workers = {
    recover: [
      { signIn: null, downloaded: null, asked: 'Run' as const },
      { signIn: ada, downloaded: null, asked: 'Run' as const },
      {
        signIn: ada,
        downloaded: downloadedOf('aaaa'),
        asked: 'Run' as const,
      },
      {
        signIn: ada,
        downloaded: downloadedOf('aaaa'),
        asked: 'Stop' as const,
      },
    ].map((found) => ({
      _tag: 'Recovered' as const,
      computerId: found.signIn === null ? null : 'ada-macbook',
      ...found,
    })),
    look: [{ _tag: 'SignInChanged' }, { _tag: 'LookFailed' }],
    checkIn: [
      { _tag: 'RunAsked', release: first, told: null },
      { _tag: 'RunAsked', release: newer, told: DAMAGED },
      {
        _tag: 'LauncherOutdated',
        why: OUTDATED,
        told: null,
      },
      { _tag: 'StopAsked', told: null },
      { _tag: 'SignOutAsked', why: REMOVED },
      { _tag: 'CloudNotReached' },
    ],
    download: (key: string | undefined) => [
      {
        _tag: 'Downloaded',
        downloaded: (key ?? '').startsWith('bbbb')
          ? downloadedOf('bbbb')
          : downloadedOf('aaaa'),
      },
      { _tag: 'DownloadFailed', why: DAMAGED },
    ],
    tellProblem: [{ _tag: 'CheckAsked' }],
    signOut: [{ _tag: 'SignedOutHere' }, { _tag: 'SignOutFailed' }],
  } satisfies Explore['workers'];

  const oneConnect = ({
    state,
    model,
    children,
    running,
  }: StoryRecord<typeof Launcher>) => {
    const connects = children.connect ?? [];
    expect(connects.map(({ key }) => key)).toEqual(
      state._tag === 'SignedIn' &&
        model.asked === 'Run' &&
        model.downloaded !== null
        ? [model.downloaded.sha256]
        : [],
    );
    expect(running.some(({ name }) => name === 'checkIn')).toBe(
      state._tag === 'SignedIn',
    );
  };

  const inOrder: Explore['transition'] = ({ before, message, after }) => {
    if (after.state._tag === 'SigningOut' && before.state._tag !== 'SigningOut')
      expect(message._tag).toBe('SignOutAsked');
    if (after.model.asked === 'Stop' && before.model.asked === 'Run')
      expect(['StopAsked', 'Recovered']).toContain(message._tag);
    const was = before.model.downloaded;
    const now = after.model.downloaded;
    if (now !== null && now.sha256 !== was?.sha256)
      expect(['Downloaded', 'Recovered']).toContain(message._tag);
    if (message._tag === 'Downloaded')
      expect(now?.sha256).toBe(before.model.wanted?.sha256);
    if (message._tag === 'DownloadFailed') expect(now).toEqual(was);
  };

  const messages = [
    { _tag: 'CheckAsked' },
    {
      _tag: 'ConnectChanged',
      status: { status: 'Running', why: null },
    },
  ] as const;

  it('keeps its rules in every Story of seven steps: never closed, as each try counts up to key the next Worker', () => {
    expect(
      Story.explore(Launcher, mounted, {
        messages,
        workers,
        invariant: oneConnect,
        transition: inOrder,
        depth: 7,
      }),
    ).toEqual({ states: 2600, closed: false });
  });

  it('keeps its rules in generated Stories longer than those explored', () =>
    Effect.runPromise(
      Story.check(Launcher, mounted, {
        messages: Arbitrary.map(
          Arbitrary.schema(Schema.Literals([0, 1])),
          (at) => messages[at],
        ),
        workers,
        invariant: oneConnect,
        transition: inOrder,
        runs: 300,
      }),
    ));
});
