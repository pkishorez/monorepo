import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import { Tunnel } from '../index.js';

const mounted = { input: { devtools: 'http://127.0.0.1:1' } };
const tunnel = { address: 'https://one.trycloudflare.com', key: 'a' };

const story = (play: (s: Steps<typeof Tunnel>) => void) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(Tunnel, mounted), play)),
  );

it('runs only from when it is asked for until it is closed', () =>
  story((s) => {
    expect(s.running).toEqual([]);
    s.send({ _tag: 'OpenAsked' });
    expect(s.state).toEqual({ _tag: 'Opening' });
    s.expectRunning('line', '1');
    s.send({ _tag: 'Opened', tunnel });
    expect(s.state).toEqual({ _tag: 'Open', tunnel });
    s.send({ _tag: 'OpenAsked' });
    expect(s.state).toEqual({ _tag: 'Open', tunnel });
    s.send({ _tag: 'CloseAsked' });
    expect(s.state).toEqual({ _tag: 'Closed' });
    expect(s.running).toEqual([]);
  }));

it('says why it could not open or broke, and forgets it when asked again', () =>
  story((s) => {
    const problem = 'cloudflared stopped.';
    s.send({ _tag: 'OpenAsked' });
    s.resolve('line', '1', { _tag: 'Ended', problem });
    expect(s.state).toEqual({ _tag: 'Closed' });
    expect(s.model.problem).toBe(problem);
    s.send({ _tag: 'OpenAsked' });
    expect(s.model.problem).toBeNull();
    s.send({ _tag: 'Opened', tunnel });
    s.resolve('line', '1', { _tag: 'Ended', problem });
    expect(s.model.problem).toBe(problem);
  }));

it('is closed while it opens', () =>
  story((s) => {
    s.send({ _tag: 'OpenAsked' });
    s.send({ _tag: 'CloseAsked' });
    expect(s.state).toEqual({ _tag: 'Closed' });
    expect(s.running).toEqual([]);
  }));

it('runs exactly while it is not closed, in every order', () => {
  expect(
    Story.explore(Tunnel, mounted, {
      messages: [
        { _tag: 'OpenAsked' },
        { _tag: 'CloseAsked' },
        { _tag: 'Opened', tunnel },
      ],
      workers: { line: [{ _tag: 'Ended', problem: 'broken' }] },
      invariant: ({ state, running }) =>
        expect(running.length).toBe(state._tag === 'Closed' ? 0 : 1),
      depth: 12,
    }).closed,
  ).toBe(true);
});
