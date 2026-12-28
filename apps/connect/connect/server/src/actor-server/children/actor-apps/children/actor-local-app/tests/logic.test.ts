import type { Builds } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { ExploreOptions, Steps } from '@kestack/kabuki/fake/types';
import { LocalApp } from '../index.ts';
import { statusSeen } from '../shared/index.ts';

const mounted = {
  input: { id: 'habits' },
  props: { folder: '/Users/ada/habits', onDisk: [], running: null },
};

const NEVER_BUILT = {
  current: null,
  buildsWith: null,
  problem: null,
  history: [],
};

const WHY = 'pnpm run build failed (1)';

const KEPT = {
  ...NEVER_BUILT,
  current: { serverSha256: 'aaaa', uiSha256: 'cccc', builtAt: 0 },
  history: [
    { at: 0, tookMillis: 9, restartMillis: 7, size: 4, hasFailed: false },
  ],
};

const BUILT = {
  _tag: 'Built' as const,
  serverSha256: 'bbbb',
  uiSha256: 'dddd',
  size: 5,
};

const story = (play: (s: Steps<typeof LocalApp>) => void) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(LocalApp, mounted), play)),
  );

const told = (s: Steps<typeof LocalApp>) =>
  s.emitted({ _tag: 'Changed', status: statusSeen(s.model.builds, s.state) });

const recovered = (s: Steps<typeof LocalApp>, builds: Builds) =>
  told(s.resolve('recover', { _tag: 'Recovered', builds }));

const building = (s: Steps<typeof LocalApp>) => recovered(s, NEVER_BUILT);

const ended = (
  s: Steps<typeof LocalApp>,
  how: typeof BUILT | { readonly _tag: 'BuildFailed'; readonly why: string },
) => told(s.resolve('build', buildKey(s), how));

const buildKey = (s: Steps<typeof LocalApp>) =>
  s.state._tag === 'Building' ? `${s.state.startedAt}` : '';

describe('Recovering', () => {
  it('builds an App never built before', () =>
    story((s) => {
      s.expectRunning('recover');
      building(s);
      expect(s.state._tag).toBe('Building');
      s.expectRunning('build', buildKey(s));
    }));

  it('uses the build it has, and builds nothing', () =>
    story((s) => {
      recovered(s, KEPT);
      expect(s.state._tag).toBe('Resting');
      expect(s.model.builds).toEqual(KEPT);
    }));

  it('waits to be reloaded when its last build failed', () =>
    story((s) => {
      recovered(s, { ...NEVER_BUILT, problem: { why: WHY, lines: [] } });
      expect(s.state._tag).toBe('Resting');
    }));
});

describe('Building', () => {
  it('says how it builds and what the build prints, then uses what was built', () =>
    story((s) => {
      building(s);
      told(s.send({ _tag: 'Chosen', buildsWith: 'pnpm run build' }));
      told(s.send({ _tag: 'LineSaid', line: '$ connect-app build' }));
      expect(s.state).toMatchObject({
        buildsWith: 'pnpm run build',
        lines: ['$ connect-app build'],
      });
      ended(s, BUILT);
      expect(s.state._tag).toBe('Resting');
      expect(s.model.builds).toMatchObject({
        current: { serverSha256: 'bbbb', uiSha256: 'dddd' },
        buildsWith: 'pnpm run build',
        problem: null,
        history: [{ size: 5, hasFailed: false, restartMillis: null }],
      });
    }));

  it('keeps the last good build when a build fails, and what it printed', () =>
    story((s) => {
      recovered(s, KEPT);
      told(s.send({ _tag: 'ReloadAsked' }));
      told(s.send({ _tag: 'LineSaid', line: 'Expected “}”' }));
      ended(s, { _tag: 'BuildFailed', why: WHY });
      expect(s.model.builds).toMatchObject({
        current: KEPT.current,
        problem: { why: WHY, lines: ['Expected “}”'] },
        history: [{ hasFailed: false }, { hasFailed: true, size: null }],
      });
    }));

  it('stops when asked, and changes nothing', () =>
    story((s) => {
      recovered(s, KEPT);
      told(s.send({ _tag: 'ReloadAsked' }));
      told(s.send({ _tag: 'StopAsked' }));
      expect(s.state._tag).toBe('Resting');
      expect(s.model.builds).toEqual(KEPT);
    }));

  it('builds once, however often it is asked', () =>
    story((s) => {
      building(s);
      const key = buildKey(s);
      s.send({ _tag: 'ReloadAsked' });
      expect(buildKey(s)).toBe(key);
    }));

  it('remembers only the last lines and the last builds', () =>
    story((s) => {
      building(s);
      for (let at = 0; at < 80; at++)
        told(s.send({ _tag: 'LineSaid', line: `${at}` }));
      expect(s.state).toMatchObject({ _tag: 'Building' });
      expect(s.state._tag === 'Building' && s.state.lines.length).toBe(60);
      for (let at = 0; at < 14; at++) {
        ended(s, { _tag: 'BuildFailed', why: WHY });
        told(s.send({ _tag: 'ReloadAsked' }));
      }
      expect(s.model.builds.history).toHaveLength(10);
    }));
});

it('measures how long the App took to run again, once', () =>
  story((s) => {
    building(s);
    ended(s, BUILT);
    s.props({ ...mounted.props, running: 'aaaa' });
    expect(s.running.map(({ name }) => name)).toEqual(['keep']);
    s.props({ ...mounted.props, running: 'bbbb' });
    told(s.resolve('cameBack', 'back', { _tag: 'CameBack' }));
    expect(s.model.builds.history[0]?.restartMillis).not.toBeNull();
    expect(s.running.map(({ name }) => name)).toEqual(['keep']);
  }));

describe('in any order', () => {
  const rules = {
    props: [mounted.props, { ...mounted.props, running: 'bbbb' }],
    workers: {
      recover: [
        { _tag: 'Recovered', builds: NEVER_BUILT },
        { _tag: 'Recovered', builds: KEPT },
      ],
      build: [BUILT, { _tag: 'BuildFailed', why: WHY }],
      keep: [],
      cameBack: [{ _tag: 'CameBack' }],
    },
    invariant: ({ state, running }) => {
      expect(running.filter(({ name }) => name === 'build')).toHaveLength(
        state._tag === 'Building' ? 1 : 0,
      );
    },
    transition: ({ before, after }) => {
      if (before.state._tag !== 'Recovering' && before.model.builds.current)
        expect(after.model.builds.current).not.toBeNull();
    },
  } satisfies Omit<ExploreOptions<typeof LocalApp>, 'depth'>;

  it('keeps its rules in every Story it reaches, and never closes: each build has its own time', () => {
    expect(
      Story.explore(LocalApp, mounted, {
        ...rules,
        messages: [{ _tag: 'ReloadAsked' }, { _tag: 'StopAsked' }],
        depth: 7,
      }).closed,
    ).toBe(false);
  });

  it('keeps its rules in generated Stories, whatever each Message holds', () =>
    Effect.runPromise(Story.check(LocalApp, mounted, { ...rules, runs: 300 })));
});
