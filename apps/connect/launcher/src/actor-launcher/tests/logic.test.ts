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
    version: '1.0.0',
    environment: 'test',
    cloud: 'https://connect.test',
    launcher: 'http://127.0.0.1:1',
    key: 'the-key',
    pace,
  },
};

const releaseOf = (version: string) => ({
  version,
  url: `https://connect.test/${version}/connect-server.mjs`,
  sha256: version.replaceAll('.', ''),
});

const downloadedOf = (version: string) => ({
  ...releaseOf(version),
  file: `connect-server-${version}`,
});

const first = releaseOf('1.4.0');
const newer = releaseOf('1.5.0');
const ada = { id: 'ada-sign-in', email: 'ada@kestack.test' };
const DAMAGED = 'The download of Connect 1.5.0 arrived damaged';
const OUTDATED = 'Launcher must be updated';
const STOPPED = 'This computer was stopped.';

type Launching = Steps<typeof Launcher>;

const story = (play: (s: Launching) => void) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(Launcher, mounted), play)),
  );

const recovered = (s: Launching, { signedIn = true, installed = true } = {}) =>
  s.resolve('recover', {
    _tag: 'Recovered',
    computerId: 'ada-macbook',
    downloaded: installed ? downloadedOf('1.4.0') : null,
    signIn: signedIn ? ada : null,
  });

const connectsOf = (s: Launching) =>
  (s.children.connect ?? []).map(({ key, input }) => `${key} ${input.version}`);

const namesOf = (s: Launching) => s.running.map(({ name }) => name);

describe('Recovering', () => {
  it('starts signed out when nobody signed in on the computer', () =>
    story((s) => {
      expect(s.state).toEqual({ _tag: 'Recovering', why: null });
      recovered(s, { signedIn: false });
      expect(s.state).toEqual({ _tag: 'SignedOut', why: null });
      expect(namesOf(s)).toEqual(['save', 'look']);
      expect(connectsOf(s)).toEqual([]);
    }));

  it('starts the last Connect it installed at once, before it asks Cloud', () =>
    story((s) => {
      recovered(s);
      expect(s.state).toEqual({ _tag: 'SignedIn', signIn: ada });
      expect(connectsOf(s)).toEqual(['140 1.4.0']);
      expect(s.children.connect?.[0]?.input).toMatchObject({
        launcher: 'http://127.0.0.1:1',
        key: 'the-key',
        file: 'connect-server-1.4.0',
      });
      expect(namesOf(s)).toEqual(['save', 'look', 'checkIn']);
    }));
});

describe('SignedIn', () => {
  it('downloads the Connect Cloud expects before the old one stops', () =>
    story((s) => {
      recovered(s).resolve('checkIn', {
        _tag: 'VersionExpected',
        release: newer,
        told: null,
      });
      s.expectRunning('download', '150#0');
      expect(connectsOf(s)).toEqual(['140 1.4.0']);
      s.resolve('download', {
        _tag: 'Downloaded',
        downloaded: downloadedOf('1.5.0'),
      });
      expect(connectsOf(s)).toEqual(['150 1.5.0']);
      expect(namesOf(s)).not.toContain('download');
    }));

  it('keeps the old Connect when a download fails, and tells Cloud why', () =>
    story((s) => {
      recovered(s)
        .resolve('checkIn', {
          _tag: 'VersionExpected',
          release: newer,
          told: null,
        })
        .resolve('download', { _tag: 'DownloadFailed', why: DAMAGED });
      expect(connectsOf(s)).toEqual(['140 1.4.0']);
      expect(s.model.downloadFailed).toBe(DAMAGED);
      s.expectRunning('checkIn', `1:${DAMAGED}`);
      s.expectRunning('download', '150#1');
    }));

  it('checks in again, a little later, while Cloud is away', () =>
    story((s) => {
      recovered(s).resolve('checkIn', { _tag: 'CloudNotReached' });
      expect(s.model.checkIn).toEqual({ number: 1, after: pace.again });
      expect(connectsOf(s)).toEqual(['140 1.4.0']);
    }));

  it('checks in at once when Connect asks it to', () =>
    story((s) => {
      recovered(s).send({ _tag: 'CheckAsked' });
      expect(s.model.checkIn).toEqual({ number: 1, after: 0 });
      s.expectRunning('checkIn', '1:null');
    }));

  it('keeps what its Connect last said', () =>
    story((s) => {
      const status = { version: '1.4.0', status: 'Running', why: null };
      recovered(s).childEmit('connect', '140', { _tag: 'Changed', status });
      expect(s.model.connect).toEqual(status);
      expect(launcherStatus(s)).toEqual(status);
    }));

  it('looks for a new sign-in again when looking fails', () =>
    story((s) => {
      recovered(s).resolve('look', { _tag: 'LookFailed' });
      s.expectRunning('look', '1');
    }));
});

describe('Outdated', () => {
  it('keeps the old Connect running when Connect needs a newer Launcher', () =>
    story((s) => {
      recovered(s).resolve('checkIn', {
        _tag: 'LauncherOutdated',
        why: OUTDATED,
        version: '2.0.0',
        told: null,
      });
      expect(s.state).toEqual({
        _tag: 'Outdated',
        signIn: ada,
        why: OUTDATED,
        version: '2.0.0',
      });
      expect(connectsOf(s)).toEqual(['140 1.4.0']);
      expect(launcherStatus(s)?.why).toBe(OUTDATED);
    }));
});

describe('SigningOut', () => {
  it('signs the computer out and stops Connect when Cloud says stop', () =>
    story((s) => {
      recovered(s).resolve('checkIn', { _tag: 'StopAsked', why: STOPPED });
      expect(s.state).toEqual({ _tag: 'SigningOut', why: STOPPED });
      expect(connectsOf(s)).toEqual([]);
      s.resolve('signOut', { _tag: 'SignOutFailed' }).expectRunning(
        'signOut',
        '1',
      );
      s.resolve('signOut', { _tag: 'SignedOutHere' });
      expect(s.state).toEqual({ _tag: 'SignedOut', why: STOPPED });
      expect(s.model.computerId).toBe('ada-macbook');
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
      expect(connectsOf(s)).toEqual(['140 1.4.0']);
    }));
});

describe('in any order', () => {
  type Explore = ExploreOptions<typeof Launcher>;

  const told = (key: string | undefined) => {
    const problem = (key ?? '').slice((key ?? '').indexOf(':') + 1);
    return problem === 'null' ? null : problem;
  };

  const workers = {
    recover: [false, true].flatMap((signedIn) =>
      [null, downloadedOf('1.4.0')].map((downloaded) => ({
        _tag: 'Recovered' as const,
        computerId: 'ada-macbook',
        downloaded,
        signIn: signedIn ? ada : null,
      })),
    ),
    look: [{ _tag: 'SignInChanged' }, { _tag: 'LookFailed' }],
    checkIn: (key: string | undefined) => [
      { _tag: 'VersionExpected', release: first, told: told(key) },
      { _tag: 'VersionExpected', release: newer, told: told(key) },
      {
        _tag: 'LauncherOutdated',
        why: OUTDATED,
        version: '2.0.0',
        told: told(key),
      },
      { _tag: 'StopAsked', why: STOPPED },
      { _tag: 'CloudNotReached' },
    ],
    download: (key: string | undefined) => [
      {
        _tag: 'Downloaded',
        downloaded: (key ?? '').startsWith('150')
          ? downloadedOf('1.5.0')
          : downloadedOf('1.4.0'),
      },
      { _tag: 'DownloadFailed', why: DAMAGED },
    ],
    signOut: [{ _tag: 'SignedOutHere' }, { _tag: 'SignOutFailed' }],
  } satisfies Explore['workers'];

  const signedIn = (tag: string) => tag === 'SignedIn' || tag === 'Outdated';

  const oneConnect = ({
    state,
    model,
    children,
    running,
  }: StoryRecord<typeof Launcher>) => {
    const connects = children.connect ?? [];
    expect(connects.map(({ key }) => key)).toEqual(
      signedIn(state._tag) && model.downloaded !== null
        ? [model.downloaded.sha256]
        : [],
    );
    expect(running.some(({ name }) => name === 'checkIn')).toBe(
      signedIn(state._tag),
    );
  };

  const inOrder: Explore['transition'] = ({ before, message, after }) => {
    if (after.state._tag === 'SigningOut' && before.state._tag !== 'SigningOut')
      expect(message._tag).toBe('StopAsked');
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
      status: { version: '1.4.0', status: 'Running', why: null },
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
    ).toEqual({ states: 3262, closed: false });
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
