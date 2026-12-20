import { Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Actor } from '../../core/index.ts';
import { Story } from '../index.ts';
import {
  Account,
  CarelessDoor,
  Counter,
  Door,
  LooseCounter,
  Search,
  Uploads,
  mounted,
  shut,
} from './story-actors.ts';

const failure = (effect: Effect.Effect<void>) =>
  Effect.runPromise(
    effect.pipe(
      Effect.as(''),
      Effect.catchDefect((error) => Effect.succeed((error as Error).message)),
    ),
  );

describe('Story.check', () => {
  it('finds a planted bug, and writes the shrunk Story as steps', async () => {
    const message = await failure(
      Story.check(
        LooseCounter,
        {},
        { invariant: ({ model }) => model.count <= 3, seed: 1 },
      ),
    );
    expect(message).toMatch(/^Story\.check: the invariant returned false:/);
    expect(message).toMatch(/\n\nStory\.start\(Counter, \{\}\)\n {2}\.send\(/);
    expect(message).toMatch(/Replay it with \{ replay: /);
  });

  it('passes a correct Actor', async () => {
    expect(
      await failure(
        Story.check(
          Counter,
          {},
          { invariant: ({ model }) => model.count <= 3, runs: 50 },
        ),
      ),
    ).toBe('');
  });

  it('moves Props, and what running Workers and Commands report', async () => {
    const removals = {
      messages: Schema.TaggedStruct('RemoveAsked', {
        name: Schema.Literals(['Mac', 'PC']),
      }),
      workers: {
        remove: [
          { _tag: 'Removed', name: 'Mac' },
          { _tag: 'Removed', name: 'PC' },
        ],
      },
      commands: { notify: [{ _tag: 'Noticed' }] },
      seed: 1,
    } as const;
    expect(
      await failure(
        Story.check(Account, mounted, {
          ...removals,
          props: [{ verified: false }],
          invariant: ({ state, props }) =>
            state._tag !== 'Removing' || props.verified,
        }),
      ),
    ).toMatch(/\.props\(\{ verified: false \}\)/);
    expect(
      await failure(
        Story.check(Account, mounted, {
          ...removals,
          invariant: ({ model }) => model.notices === 0,
        }),
      ),
    ).toMatch(/\.resolve\('notify', \{ _tag: 'Noticed' \}\)/);
  });
});

describe('Story.check on an Actor with no Messages', () => {
  const Gauge = Actor.define('Gauge', {
    props: { level: Schema.Number },
    message: {},
  }).build({});
  const Still = Actor.define('Still', { message: {} }).build({});

  it('runs the moves there are, here Props', async () => {
    expect(
      await failure(
        Story.check(
          Gauge,
          { props: { level: 1 } },
          {
            props: [{ level: 2 }, { level: -1 }],
            invariant: ({ props }) => props.level >= 0,
            seed: 1,
          },
        ),
      ),
    ).toMatch(/\.props\(\{ level: -1 \}\)/);
  });

  it('with no moves at all, checks the invariant on init', async () => {
    expect(
      await failure(Story.check(Still, {}, { invariant: () => true })),
    ).toBe('');
    expect(
      await failure(Story.check(Still, {}, { invariant: () => false })),
    ).toMatch(/the invariant returned false/);
  });
});

describe('Story.explore', () => {
  it('finds an order bug, with the shortest path as Story steps', () => {
    expect(() =>
      Story.explore(CarelessDoor, {}, { invariant: shut, depth: 4 }),
    ).toThrow(
      [
        'Story.explore: the invariant returned false:',
        '',
        'Story.start(Door, {})',
        "  .send({ _tag: 'Opened' })",
        "  .send({ _tag: 'Locked' })",
        '',
        "  state: { _tag: 'Single' }",
        '  model: { open: true, locked: true }',
        '  running: nothing',
      ].join('\n'),
    );
  });

  it('reports only for what is running, and checks each Update', () => {
    expect(() =>
      Story.explore(Account, mounted, {
        messages: [{ _tag: 'RemoveAsked', name: 'Mac' }],
        workers: {
          remove: [
            { _tag: 'Removed', name: 'Mac' },
            { _tag: 'Removed', name: 'PC' },
          ],
        },
        transition: ({ before, message }) =>
          message._tag !== 'Removed' ||
          (before.state._tag === 'Removing' &&
            before.state.name === message.name),
        depth: 3,
      }),
    ).toThrow(
      [
        "Story.explore: the transition returned false on { _tag: 'Removed', name: 'PC' }, from { _tag: 'Removing', name: 'Mac' } { email: 'ada@kestack.dev', computers: ['Mac', 'PC'], notices: 0 } to { _tag: 'Idle' } { email: 'ada@kestack.dev', computers: ['Mac'], notices: 0 }:",
        '',
        "Story.start(Account, { input: { email: 'ada@kestack.dev' }, props: { verified: true } })",
        "  .send({ _tag: 'RemoveAsked', name: 'Mac' })",
        "  .resolve('remove', { _tag: 'Removed', name: 'PC' })",
      ].join('\n'),
    );
  });

  it('reports for each key a Worker of `each` runs for', () => {
    expect(() =>
      Story.explore(
        Uploads,
        {},
        {
          messages: [],
          workers: { upload: (key) => [{ _tag: 'Done', id: key ?? '' }] },
          invariant: ({ model }) => !model.done.includes('2'),
          depth: 2,
        },
      ),
    ).toThrow(
      [
        'Story.explore: the invariant returned false:',
        '',
        'Story.start(Uploads, {})',
        "  .resolve('upload', '2', { _tag: 'Done', id: '2' })",
      ].join('\n'),
    );
  });

  it('is closed on a finite Actor', () => {
    expect(Story.explore(Door, {}, { invariant: shut, depth: 10 })).toEqual({
      states: 3,
      closed: true,
    });
    expect(Story.explore(Counter, {}, { depth: 10 })).toEqual({
      states: 4,
      closed: true,
    });
    expect(Story.explore(Counter, {}, { depth: 1 })).toEqual({
      states: 3,
      closed: false,
    });
  });

  it('throws when it runs out of its states budget', () => {
    expect(() =>
      Story.explore(LooseCounter, {}, { depth: 20, states: 5 }),
    ).toThrow(
      /^Story\.explore: the budget of 5 states ran out at depth 3 of 20, so nothing is claimed: raise `states` or lower `depth`$/,
    );
  });

  it('throws naming the Message and field it has no values for', () => {
    expect(() => Story.explore(Search, {}, { depth: 1 })).toThrow(
      'Story.explore: the Message Typed has no values for its field text: give examples on its Schema, or list messages',
    );
    expect(
      Story.explore(
        Search,
        {},
        {
          messages: [{ _tag: 'Typed', text: 'a' }],
          depth: 2,
        },
      ),
    ).toEqual({ states: 2, closed: true });
  });

  it('sends every Message in the Shape by default', () => {
    expect(() => Story.explore(Account, mounted, { depth: 3 })).toThrow(
      [
        "Story.explore: the step threw: Story: send({ _tag: 'Broke' }): it broke:",
        '',
        "Story.start(Account, { input: { email: 'ada@kestack.dev' }, props: { verified: true } })",
        "  .send({ _tag: 'Broke' })",
      ].join('\n'),
    );
  });
});
