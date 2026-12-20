import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { App } from '../index.ts';

const mounted = { input: { app: 'todos' } };

describe('App', () => {
  it('opens on the app it was given', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.map(Story.make(App, mounted), (s) => {
          expect(s.model).toEqual({ app: 'todos' });
          expect(s.running).toEqual([]);
        }),
      ),
    ));

  it('has nothing more to explore: it takes no Messages, and only reads', () => {
    expect(
      Story.explore(App, mounted, {
        invariant: ({ model }) => model.app === 'todos',
        depth: 1,
      }),
    ).toEqual({ states: 1, closed: true });
  });
});
