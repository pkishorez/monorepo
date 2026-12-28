import { Arbitrary, Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { ExploreOptions, Steps } from '@kestack/kabuki/fake/types';
import type { OpenPage } from '../../../../../../chromium/contract/index.js';
import { Browser } from '../index.js';

const page = {} as OpenPage;

const mounted = {
  input: {
    chosen: {
      id: 'browser-1.web.main.shop',
      folder: '/shop/.workbench/web',
      number: 1,
      url: 'https://web',
      port: 1,
      scenario: null,
      profile: '/browsers/1',
      log: '/browsers/1.log',
    },
  },
};

const story = (play: (s: Steps<typeof Browser>) => void) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(Browser, mounted), play)),
  );

const ended = (s: Steps<typeof Browser>, problem = '') =>
  s.resolve('life', '1', { _tag: 'Ended', problem });

describe('Opening', () => {
  it('downloads Chrome only when it has to, then opens', () =>
    story((s) => {
      expect(s.state).toEqual({ _tag: 'Opening' });
      s.expectRunning('life', '1');
      s.send({ _tag: 'DownloadNeeded' });
      expect(s.state).toEqual({ _tag: 'Downloading' });
      s.send({ _tag: 'Downloaded' }).send({ _tag: 'Opened', page });
      expect(s.state).toEqual({ _tag: 'Open', page });
      s.expectRunning('life', '1');
    }));

  it('fails with what went wrong, while downloading too', () =>
    story((s) => {
      s.send({ _tag: 'DownloadNeeded' });
      ended(s, 'No network.');
      expect(s.state).toEqual({ _tag: 'Failed', problem: 'No network.' });
      expect(s.running).toEqual([]);
    }));

  it('is closed halfway', () =>
    story((s) => {
      s.send({ _tag: 'CloseAsked' });
      expect(s.state).toEqual({ _tag: 'Closing' });
      ended(s).emitted({ _tag: 'Went' });
    }));
});

describe('Open', () => {
  it('knows the address of its page', () =>
    story((s) => {
      s.send({ _tag: 'Opened', page }).send({
        _tag: 'Moved',
        url: 'https://web/orders',
      });
      expect(s.model.url).toBe('https://web/orders');
    }));

  it('is gone only once Chrome is', () =>
    story((s) => {
      s.send({ _tag: 'Opened', page }).send({ _tag: 'CloseAsked' });
      s.expectRunning('life', '1');
      ended(s).emitted({ _tag: 'Went' });
    }));

  it('fails when Chrome ends by itself, and is then put away', () =>
    story((s) => {
      s.send({ _tag: 'Opened', page });
      ended(s, 'Chrome closed by itself.');
      expect(s.state._tag).toBe('Failed');
      s.send({ _tag: 'CloseAsked' }).emitted({ _tag: 'Went' });
    }));
});

describe('in any order', () => {
  const messages = [
    { _tag: 'DownloadNeeded' },
    { _tag: 'Downloaded' },
    { _tag: 'Opened', page },
    { _tag: 'Moved', url: 'https://web/orders' },
    { _tag: 'CloseAsked' },
  ] as const;

  const rules = {
    workers: { life: [{ _tag: 'Ended', problem: 'broken' }] },
    invariant: ({ state, running }) => {
      expect(running).toEqual(
        state._tag === 'Failed'
          ? []
          : [{ kind: 'worker', name: 'life', key: '1' }],
      );
    },
    transition: ({ before, after }) => {
      if (before.state._tag === 'Closing')
        expect(after.state._tag).toBe('Closing');
    },
  } satisfies Omit<ExploreOptions<typeof Browser>, 'depth' | 'messages'>;

  it('keeps its rules in every Story, and runs out of new ones', () => {
    expect(
      Story.explore(Browser, mounted, { ...rules, messages, depth: 20 }).closed,
    ).toBe(true);
  });

  it('keeps its rules in generated Stories', () =>
    Effect.runPromise(
      Story.check(Browser, mounted, {
        ...rules,
        messages: Arbitrary.map(
          Arbitrary.schema(
            Schema.Int.check(
              Schema.isBetween({ minimum: 0, maximum: messages.length - 1 }),
            ),
          ),
          (at) => messages[at]!,
        ),
        runs: 200,
      }),
    ));
});
