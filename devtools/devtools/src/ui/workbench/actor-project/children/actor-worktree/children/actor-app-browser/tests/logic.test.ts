import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { StoryRecord } from '@kestack/kabuki/fake/types';
import { AppBrowser } from '../index.js';

const mounted = {
  props: {
    project: 'monorepo',
    worktree: 'feat-workbench',
    instance: 'connect-ui',
    browser: '1',
  },
};

const MOVED = {
  _tag: 'Acted',
  act: { _tag: 'Moved', x: 1, y: 1 },
} as const;

const DOWN = { _tag: 'Refused', message: 'DevTools isn’t running.' } as const;

const invariant = ({ state, model }: StoryRecord<typeof AppBrowser>) =>
  state._tag === 'Idle' && model.waiting.length === 0;

const commands = {
  pass: [{ _tag: 'Passed' }],
  closeThenLeave: [DOWN],
} as const;

it('says why it could not be stopped', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.map(Story.make(AppBrowser, mounted), (s) => {
        s.send(DOWN);
        expect(s.model.refused?.message).toBe(DOWN.message);
      }),
    ),
  ));

it('passes nothing on while the browser is not known, in every Story', () => {
  expect(
    Story.explore(AppBrowser, mounted, {
      invariant,
      commands,
      messages: [MOVED, { _tag: 'Passed' }, { _tag: 'Closed' }, DOWN],
      depth: 10,
    }).closed,
  ).toBe(true);
});

it('passes nothing on while the browser is not known, in generated Stories', () =>
  Effect.runPromise(Story.check(AppBrowser, mounted, { invariant, commands })));
