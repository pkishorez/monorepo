import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { checkAbout } from '@kestack/connect-contracts/compatibility';
import { Story } from '@kestack/kabuki/fake';
import type {
  ExploreOptions,
  Steps,
  StoryRecord,
} from '@kestack/kabuki/fake/types';
import { Server } from '../index.ts';

const mounted = {
  input: {
    computerId: 'ada-macbook',
    name: 'Ada-MacBook',
    version: '1.4.0',
    connect: 'http://127.0.0.1:4000',
    pace: { again: 50, longest: 1_000 },
  },
};

const about = (name: string, version: string) =>
  checkAbout('1.0')({ name, version, description: 'One it met' });

const cloud = about('Cloud', '1.0');
const launcher = about('Launcher', '1.0');
const newerCloud = about('Cloud', '2.0');

const ADDRESS = 'https://fake-1.trycloudflare.com';
const ANOTHER = 'https://fake-2.trycloudflare.com';
const BROKE = 'cloudflared could not reach Cloudflare';
const STOPPED = 'This computer was stopped.';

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
      expect(workersOf(s)).toEqual(['tunnel 0']);
    }));

  it('runs no App before it met Cloud', () =>
    story((s) => {
      expect(s.children.apps).toBeUndefined();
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
  it('is too old for Cloud: tells Cloud why, and asks the Launcher to check', () =>
    story((s) => {
      s.resolve('cloud', { _tag: 'CloudReached', part: newerCloud }).resolve(
        'launcher',
        { _tag: 'LauncherReached', part: launcher },
      );
      expect(s.state._tag).toBe('Outdated');
      const why = s.state._tag === 'Outdated' ? s.state.why : '';
      expect(why).toContain('Connect 1.4.0 must be updated');
      expect(workersOf(s)).toEqual([
        `tell ${JSON.stringify({ _tag: 'Offline', why })}#0`,
        'check Outdated#0',
      ]);
      s.resolve('check', { _tag: 'CheckFailed' }).expectRunning(
        'check',
        'Outdated#1',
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
        `tell ${JSON.stringify({ _tag: 'Offline', why: BROKE })}#0`,
      ]);
    }));
});

describe('Online', () => {
  it('tells Cloud its address once, and again only after a failed tell', () =>
    story((s) => {
      met(s).resolve('tunnel', { _tag: 'TunnelOpened', address: ADDRESS });
      expect(s.state).toEqual({ _tag: 'Online', address: ADDRESS });
      const told = JSON.stringify({ _tag: 'Online', address: ADDRESS });
      s.resolve('tell', { _tag: 'TellFailed' }).expectRunning(
        'tell',
        `${told}#1`,
      );
      s.resolve('tell', { _tag: 'Told', told });
      expect(workersOf(s)).toEqual(['tunnel 0']);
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
          computerId: 'ada-macbook',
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
  it('stops when Cloud refuses it, and asks the Launcher to check with Cloud', () =>
    story((s) => {
      met(s)
        .resolve('tunnel', { _tag: 'TunnelOpened', address: ADDRESS })
        .resolve('tell', { _tag: 'StopAsked', why: STOPPED });
      expect(s.state).toEqual({ _tag: 'Stopping', why: STOPPED });
      expect(workersOf(s)).toEqual(['check Stopping#0']);
      expect(s.children.apps).toBeUndefined();
      s.resolve('check', { _tag: 'CheckedWithCloud' });
    }));
});

type Explore = ExploreOptions<typeof Server>;

const keyOf = (key: string | undefined) => key ?? '';

const workers = {
  cloud: [
    { _tag: 'CloudReached', part: cloud },
    { _tag: 'CloudReached', part: newerCloud },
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
  tell: (key: string | undefined) => [
    { _tag: 'Told', told: keyOf(key).slice(0, keyOf(key).lastIndexOf('#')) },
    { _tag: 'TellFailed' },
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
  if (before.state._tag === 'Stopping')
    expect(after.state._tag).toBe('Stopping');
  if (after.state._tag === 'Online' && before.state._tag !== 'Online')
    expect(message).toEqual({
      _tag: 'TunnelOpened',
      address: after.state.address,
    });
  if (before.state._tag === 'Connecting' && after.state._tag === 'Connecting')
    expect(after.state.tries).toBeGreaterThanOrEqual(before.state.tries);
};

describe('in any order', () => {
  it('keeps its rules in every Story of ten steps: never closed, as each failed try counts up to key the next Worker', () => {
    const explored = Story.explore(Server, mounted, {
      messages: [],
      workers,
      invariant: metBoth,
      transition: inOrder,
      depth: 10,
    });
    expect(explored).toEqual({ states: 4857, closed: false });
  });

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
