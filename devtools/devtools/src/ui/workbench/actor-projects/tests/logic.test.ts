import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import { Projects } from '../index.js';

const story = (play: (s: Steps<typeof Projects>) => void) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(Projects, {}), play)));

const invariant = ({
  state,
  model,
}: {
  readonly state: { readonly _tag: string };
  readonly model: { readonly opened: number };
}) => state._tag === 'Idle' || model.opened > 0;

describe('Projects', () => {
  it('opens the project chosen, and closes the folders', () =>
    story((s) => {
      s.send({ _tag: 'AddAsked' });
      expect(s.state).toEqual({ _tag: 'Choosing' });
      s.childEmit('picker', '1', { _tag: 'Chosen', project: 'blog' });
      expect(s.state).toEqual({ _tag: 'Idle' });
      expect(s.running).toHaveLength(1);
      s.expectRunning(s.running[0]!.name);
    }));

  it('stays where it is when a project is added after the folders are closed', () =>
    story((s) => {
      s.send({ _tag: 'AddAsked' }).send({ _tag: 'Dismissed' });
      s.childEmit('picker', '1', { _tag: 'Chosen', project: 'blog' });
      expect(s.state).toEqual({ _tag: 'Idle' });
      expect(s.running).toHaveLength(0);
    }));

  it('starts from the home folder each time', () =>
    story((s) => {
      s.send({ _tag: 'AddAsked' })
        .send({ _tag: 'Dismissed' })
        .send({ _tag: 'AddAsked' });
      expect(s.model.opened).toBe(2);
    }));

  it('has a picker whenever it is choosing, in generated Stories', () =>
    Effect.runPromise(Story.check(Projects, {}, { invariant })));

  it('has a picker whenever it is choosing, in every Story of six steps: never closed, as each opening is counted to start a new picker', () => {
    expect(Story.explore(Projects, {}, { invariant, depth: 6 }).closed).toBe(
      false,
    );
  });
});
