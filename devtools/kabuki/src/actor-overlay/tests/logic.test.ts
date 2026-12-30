import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import { Overlay } from '../index.ts';
import { NARROWEST, PLACE, WIDTH } from '../shared/index.ts';

type Shown = 'Closed' | 'Open';

const mountedAs = (shown: Shown) =>
  ({
    input: { shown, width: WIDTH, button: PLACE, speed: 1, shortcut: 'ctrl+/' },
  }) as const;

const story = (shown: Shown, play: (s: Steps<typeof Overlay>) => void) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(Overlay, mountedAs(shown)), play)),
  );

describe('Closed', () => {
  it('starts closed, with its Inspector asleep, and wakes it once it opens', () =>
    story('Closed', (s) => {
      expect(s.state).toEqual({ _tag: 'Closed' });
      expect(s.children.inspector?.props).toEqual({
        awake: false,
        speed: 1,
      });
      s.send({ _tag: 'Opened' }).expectRunning('keep');
      expect(s.children.inspector?.props).toEqual({ awake: true, speed: 1 });
    }));

  it('opens, and remembers it is open', () =>
    story('Closed', (s) => {
      s.send({ _tag: 'Opened' }).expectRunning('keep');
      expect(s.state).toEqual({ _tag: 'Open' });
    }));
});

describe('Open', () => {
  it('closes, and remembers it is closed', () =>
    story('Open', (s) => {
      s.send({ _tag: 'Closed' }).expectRunning('keep');
      expect(s.state).toEqual({ _tag: 'Closed' });
    }));

  it('keeps its width within what fits', () =>
    story('Open', (s) => {
      s.send({ _tag: 'Resized', width: 100 }).expectRunning('keep');
      expect(s.model.width).toBe(NARROWEST);
    }));

  it('keeps its button where it was moved to', () =>
    story('Open', (s) => {
      s.send({ _tag: 'Moved', to: { x: 0, y: 1 } }).expectRunning('keep');
      expect(s.model.button).toEqual({ x: 0, y: 1 });
    }));

  it('keeps the speed picked, and gives it back to the Inspector', () =>
    story('Open', (s) => {
      s.childEmit('inspector', {
        _tag: 'SpeedPicked',
        speed: 3,
      }).expectRunning('keep');
      expect(s.children.inspector?.props).toEqual({ awake: true, speed: 3 });
    }));
});

describe('Aside', () => {
  it('steps aside while the page shows a box, and comes back when asked', () =>
    story('Open', (s) => {
      s.childEmit('inspector', { _tag: 'Located' }).expectRunning('keep');
      expect(s.state).toEqual({ _tag: 'Aside' });
      s.send({ _tag: 'Opened' }).expectRunning('keep');
      expect(s.state).toEqual({ _tag: 'Open' });
    }));

  it('steps aside once a Move or a Scene is played, so the app is seen, and comes back when it fails', () =>
    story('Open', (s) => {
      s.childEmit('inspector', { _tag: 'Acted' }).expectRunning('keep');
      expect(s.state).toEqual({ _tag: 'Aside' });
      s.childEmit('inspector', { _tag: 'Failed' }).expectRunning('keep');
      expect(s.state).toEqual({ _tag: 'Open' });
    }));

  it('steps aside while a tap picks an Actor, and comes back once it is picked', () =>
    story('Open', (s) => {
      s.childEmit('inspector', { _tag: 'Picking' }).expectRunning('keep');
      expect(s.state).toEqual({ _tag: 'Aside' });
      s.childEmit('inspector', { _tag: 'Picked' }).expectRunning('keep');
      expect(s.state).toEqual({ _tag: 'Open' });
    }));

  it('closes from aside', () =>
    story('Open', (s) => {
      s.childEmit('inspector', { _tag: 'Located' }).expectRunning('keep');
      s.send({ _tag: 'Closed' }).expectRunning('keep');
      expect(s.state).toEqual({ _tag: 'Closed' });
    }));
});

describe('its rules', () => {
  it('always has the Inspector, and a width that fits, in every Story of eight steps: never closed, as each change waits to be kept in the page', () => {
    expect(
      Story.explore(Overlay, mountedAs('Closed'), {
        messages: [
          { _tag: 'Opened' },
          { _tag: 'Closed' },
          { _tag: 'SteppedAside' },
          { _tag: 'Returned' },
          { _tag: 'Resized', width: 100 },
        ],
        invariant: ({ children, model }) =>
          children.inspector !== undefined && model.width >= NARROWEST,
        depth: 8,
      }),
    ).toMatchObject({ closed: false });
  });
});
