import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { FakeApp } from '../index.js';
import { addressOf, embeddedOf } from '../shared/index.js';

const mounted = { props: { id: 'hybrid' } };

describe('the window', () => {
  it('keeps the size chosen, a preset or one dragged to, on this device', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.map(Story.make(FakeApp, mounted), (s) => {
          s.send({
            _tag: 'WindowChosen',
            preset: 'phone',
            size: { width: 390, height: 892 },
          }).expectRunning('preferences.upsert');
          s.send({
            _tag: 'WindowChosen',
            preset: null,
            size: { width: 500, height: 700 },
          }).expectRunning('preferences.upsert');
          s.send({
            _tag: 'WindowChosen',
            preset: 'fit',
            size: null,
          }).expectRunning('preferences.upsert');
        }),
      ),
    ));
});

describe('Opening', () => {
  it('opens waiting to hear what DevTools keeps, with the Panel of the tab named for the app', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.map(Story.make(FakeApp, mounted), (s) => {
          expect(s.state).toEqual({ _tag: 'Opening' });
          expect(s.children.tab?.props).toEqual({ name: 'beside-hybrid' });
          expect(s.running).toEqual([{ kind: 'worker', name: 'open' }]);
        }),
      ),
    ));

  it('builds the app first when DevTools has no build of it', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.map(Story.make(FakeApp, mounted), (s) => {
          s.send({ _tag: 'Opened', folder: '/code/hybrid' });
          expect(s.state).toEqual({
            _tag: 'Rebuilding',
            folder: '/code/hybrid',
            line: '',
          });
          expect(s.running).toEqual([{ kind: 'worker', name: 'build' }]);
          s.send({ _tag: 'Refused', message: 'It broke.' });
          expect(s.state).toEqual({
            _tag: 'Failed',
            folder: '/code/hybrid',
            message: 'It broke.',
          });
          s.send({ _tag: 'RebuildAsked' }).send({ _tag: 'Rebuilt' });
          expect(s.state).toEqual({ _tag: 'Running' });
        }),
      ),
    ));

  it('shows the build there is, and rebuilds nothing it does not know', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.map(Story.make(FakeApp, mounted), (s) => {
          s.send({ _tag: 'Opened', folder: null }).send({
            _tag: 'RebuildAsked',
          });
          expect(s.state).toEqual({ _tag: 'Running' });
          expect(s.running).toEqual([]);
        }),
      ),
    ));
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
