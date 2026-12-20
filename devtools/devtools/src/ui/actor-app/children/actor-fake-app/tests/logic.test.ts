import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { FakeApp } from '../index.js';
import { addressOf, embeddedOf } from '../shared/index.js';

const mounted = { props: { id: 'hybrid' } };

describe('Running', () => {
  it('opens running, with the Panel of the tab named for the app', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.map(Story.make(FakeApp, mounted), (s) => {
          expect(s.state).toEqual({ _tag: 'Running' });
          expect(s.model).toEqual({ unstopped: null });
          expect(s.children.tab?.props).toEqual({ name: 'beside-hybrid' });
          expect(s.running).toEqual([]);
        }),
      ),
    ));

  it('neither rebuilds nor stops an app it does not know yet', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.map(Story.make(FakeApp, mounted), (s) => {
          s.send({ _tag: 'RebuildAsked' }).send({ _tag: 'StopAsked' });
          expect(s.state).toEqual({ _tag: 'Running' });
          expect(s.running).toEqual([]);
        }),
      ),
    ));

  it('stays running in every Story, since what it acts on is read, not sent', () => {
    expect(
      Story.explore(FakeApp, mounted, {
        messages: [
          { _tag: 'RebuildAsked' },
          { _tag: 'RebuildCancelled' },
          { _tag: 'Progressed', line: 'built' },
          { _tag: 'Rebuilt' },
          { _tag: 'Refused', message: 'It broke.' },
          { _tag: 'Dismissed' },
          { _tag: 'StopAsked' },
          { _tag: 'Stopped' },
          { _tag: 'StopRefused', message: 'It holds on.' },
        ],
        invariant: ({ state }) => state._tag === 'Running',
        depth: 3,
      }),
    ).toEqual({ states: 1, closed: true });
  });
});

describe('embeddedOf', () => {
  it('asks the app for a tab named for it, drawn with no Panel of its own, on the same origin', () => {
    expect(embeddedOf({ id: 'hybrid', url: '/fakes/hybrid/' })).toBe(
      '/fakes/hybrid/?kabuki-session=beside-hybrid&kabuki-embedded=1',
    );
    expect(
      embeddedOf({ id: 'hybrid', url: 'http://127.0.0.1:14400/fakes/hybrid/' }),
    ).toBe(
      'http://127.0.0.1:14400/fakes/hybrid/?kabuki-session=beside-hybrid&kabuki-embedded=1',
    );
  });
});

describe('addressOf', () => {
  it('is the path the app is at now, or where it opens before its tab connects', () => {
    const app = { url: 'http://127.0.0.1:14400/fakes/hybrid/' };
    expect(
      addressOf(
        app,
        'http://127.0.0.1:14400/fakes/hybrid/cart?kabuki-session=beside-hybrid',
      ),
    ).toBe('/fakes/hybrid/cart');
    expect(addressOf(app, null)).toBe('/fakes/hybrid/');
  });
});
