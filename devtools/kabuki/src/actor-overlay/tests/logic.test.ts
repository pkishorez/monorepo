import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import { Overlay } from '../index.ts';
import { NARROWEST, WIDTH } from '../shared/index.ts';

const KEPT = {
  width: WIDTH,
  tab: 'actors',
  shortcut: 'ctrl+/',
  button: false,
} as const;

const mountedAs = (open: boolean) => ({ input: { open, ...KEPT } });

const story = (open: boolean, play: (s: Steps<typeof Overlay>) => void) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(Overlay, mountedAs(open)), play)),
  );

describe('Closed', () => {
  it('starts closed, with no Inspector, and listens for its shortcut', () =>
    story(false, (s) => {
      expect(s.state).toEqual({ _tag: 'Closed' });
      expect(s.children.inspector).toBeUndefined();
      s.expectRunning('shortcut', 'ctrl+/');
    }));

  it('opens, and remembers it is open', () =>
    story(false, (s) => {
      s.send({ _tag: 'Opened' }).expectRunning('keep');
      expect(s.state).toEqual({ _tag: 'Open' });
      expect(s.children.inspector).toBeDefined();
    }));

  it('opens with its shortcut', () =>
    story(false, (s) => {
      s.send({ _tag: 'Toggled' }).expectRunning('keep');
      expect(s.state).toEqual({ _tag: 'Open' });
    }));
});

describe('Open', () => {
  it('closes, and remembers it is closed', () =>
    story(true, (s) => {
      s.send({ _tag: 'Closed' }).expectRunning('keep');
      expect(s.state).toEqual({ _tag: 'Closed' });
    }));

  it('keeps its width within what fits', () =>
    story(true, (s) => {
      s.send({ _tag: 'Resized', width: 100 }).expectRunning('keep');
      expect(s.model.width).toBe(NARROWEST);
    }));

  it('keeps the tab the Inspector shows', () =>
    story(true, (s) => {
      s.childEmit('inspector', { _tag: 'Switched', tab: 'console' });
      s.expectRunning('keep');
      expect(s.model.tab).toBe('console');
    }));
});

describe('Aside', () => {
  it('steps aside while the page shows a box, and comes back when asked', () =>
    story(true, (s) => {
      s.childEmit('inspector', { _tag: 'Located' });
      expect(s.state).toEqual({ _tag: 'Aside' });
      s.send({ _tag: 'Opened' });
      expect(s.state).toEqual({ _tag: 'Open' });
    }));

  it('steps aside while a tap picks an Actor, and comes back once it is picked', () =>
    story(true, (s) => {
      s.childEmit('inspector', { _tag: 'Picking' });
      expect(s.state).toEqual({ _tag: 'Aside' });
      s.childEmit('inspector', { _tag: 'Picked' });
      expect(s.state).toEqual({ _tag: 'Open' });
    }));

  it('closes from aside', () =>
    story(true, (s) => {
      s.childEmit('inspector', { _tag: 'Located' });
      s.send({ _tag: 'Toggled' }).expectRunning('keep');
      expect(s.state).toEqual({ _tag: 'Closed' });
    }));
});

describe('its rules', () => {
  it('has the Inspector exactly while it is not closed', () =>
    Effect.runPromise(
      Story.check(Overlay, mountedAs(false), {
        invariant: ({ state, children }) =>
          (state._tag === 'Closed') === (children.inspector === undefined),
        runs: 200,
      }),
    ));

  it('keeps them in every Story of eight steps: never closed, as each change waits to be kept in the page', () => {
    expect(
      Story.explore(Overlay, mountedAs(false), {
        messages: [
          { _tag: 'Opened' },
          { _tag: 'Closed' },
          { _tag: 'Toggled' },
          { _tag: 'SteppedAside' },
          { _tag: 'Returned' },
          { _tag: 'Resized', width: 100 },
          { _tag: 'Switched', tab: 'console' },
        ],
        invariant: ({ state, children, model }) =>
          (state._tag === 'Closed') === (children.inspector === undefined) &&
          model.width >= NARROWEST,
        depth: 8,
      }),
    ).toEqual({ states: 611, closed: false });
  });
});
