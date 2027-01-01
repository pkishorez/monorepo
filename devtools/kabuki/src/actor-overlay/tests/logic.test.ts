import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import { Overlay } from '../index.ts';
import { PLACE } from '../shared/index.ts';

type Shown = 'Closed' | 'Open';

const mountedAs = (shown: Shown) =>
  ({
    input: {
      shown,
      button: PLACE,
      shortcut: 'ctrl+/',
      isOutsideApp: true,
    },
  }) as const;

const story = (shown: Shown, play: (s: Steps<typeof Overlay>) => void) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(Overlay, mountedAs(shown)), play)),
  );

it('opens and closes, and remembers which', () =>
  story('Closed', (s) => {
    s.send({ _tag: 'Opened' }).expectRunning('keep');
    expect(s.state).toEqual({ _tag: 'Open' });
    s.send({ _tag: 'Closed' }).expectRunning('keep');
    expect(s.state).toEqual({ _tag: 'Closed' });
  }));

it('keeps its button where it was moved to, open or closed', () =>
  story('Open', (s) => {
    s.send({ _tag: 'Moved', to: { x: 0, y: 1 } }).expectRunning('keep');
    expect(s.model.button).toEqual({ x: 0, y: 1 });
  }));

it('shows on its button how far a flow is, while it is closed too', () =>
  story('Closed', (s) => {
    const mark = {
      _tag: 'Playing',
      at: 1,
      total: 3,
      done: 0.5,
      isLocked: true,
    } as const;
    s.childEmit('flows', { _tag: 'Marked', mark });
    expect(s.model.mark).toEqual(mark);
  }));

const mark = {
  _tag: 'Playing',
  at: 0,
  total: 3,
  done: 0,
  isLocked: true,
} as const;

it('shrinks to the small player the moment a flow plays, and its button hides and shows that', () =>
  story('Open', (s) => {
    s.childEmit('flows', { _tag: 'Marked', mark });
    s.childEmit('flows', { _tag: 'Started' }).expectRunning('keep');
    expect(s.state).toEqual({ _tag: 'Small' });
    s.send({ _tag: 'Pressed' }).expectRunning('keep');
    expect(s.state).toEqual({ _tag: 'Closed' });
    s.send({ _tag: 'Pressed' }).expectRunning('keep');
    expect(s.state).toEqual({ _tag: 'Small' });
  }));

it('goes from small to the flows and back while one plays, and away with nothing played', () =>
  story('Open', (s) => {
    s.childEmit('flows', { _tag: 'Marked', mark });
    s.send({ _tag: 'Closed' }).expectRunning('keep');
    expect(s.state).toEqual({ _tag: 'Small' });
    s.send({ _tag: 'Opened' }).expectRunning('keep');
    s.childEmit('flows', { _tag: 'Marked', mark: { _tag: 'Nothing' } });
    s.send({ _tag: 'Closed' }).expectRunning('keep');
    expect(s.state).toEqual({ _tag: 'Closed' });
    s.send({ _tag: 'Pressed' }).expectRunning('keep');
    expect(s.state).toEqual({ _tag: 'Open' });
  }));

it('keeps how a flow went until it is put away', () =>
  story('Closed', (s) => {
    const ended = { _tag: 'Ended', isOk: true } as const;
    s.childEmit('flows', { _tag: 'Marked', mark: ended });
    s.send({ _tag: 'Pressed' }).expectRunning('keep');
    expect(s.state).toEqual({ _tag: 'Small' });
    expect(s.model.mark).toEqual(ended);
    s.send({ _tag: 'Pressed' }).expectRunning('keep');
    expect(s.model.mark).toEqual({ _tag: 'Nothing' });
  }));

it('always has its flows, in every Story of eight steps: never closed, as each change waits to be kept in the page', () => {
  expect(
    Story.explore(Overlay, mountedAs('Closed'), {
      messages: [{ _tag: 'Opened' }, { _tag: 'Closed' }, { _tag: 'Pressed' }],
      invariant: ({ children }) => children.flows !== undefined,
      depth: 8,
    }),
  ).toMatchObject({ closed: false });
});
