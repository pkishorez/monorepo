import { Effect, Schema, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type { ChatEvent } from '@kestack/connect-protocol/agent';
import { Action } from '../define/index.ts';
import { fakeAgent } from '../ui/services/host/fake/index.ts';
import { exampleOf, labelOf, rowsOf } from '../ui/shared/index.ts';
import { BooksPlugin, markRead } from './books.ts';

const COMPUTERS = Effect.succeed([
  { id: 'ada', name: 'Ada-MacBook', online: true },
]);

const MODEL = { provider: 'claude', model: 'claude-sonnet-4-5' } as const;

const untilWaiting = (events: ReadonlyArray<ChatEvent>) =>
  events.at(-1)?._tag === 'Ended';

describe('the fake agent', () => {
  it('streams a short reply, then holds the Plugin’s warning mutation with its example', async () => {
    const ran: Array<unknown> = [];
    const events = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const agent = yield* fakeAgent({
            definition: BooksPlugin,
            computers: COMPUTERS,
            run: (computer, action, input) =>
              Effect.sync(() => {
                ran.push({ computer, action, input });
                return { id: 'ada', title: 'Dune', read: true };
              }),
            pace: 0,
          });
          const first = yield* Stream.runCollect(
            agent.start({
              computer: 'ada',
              target: 'ada',
              model: MODEL,
              text: 'Hi',
            }),
          );
          const held = first.find((event) => event._tag === 'ApprovalHeld');
          if (held?._tag !== 'ApprovalHeld') return first;
          yield* agent.respond({
            computer: 'ada',
            chat: 'chat-1',
            approval: held.approval,
            approve: true,
          });
          let ended = 0;
          return yield* Stream.runCollect(
            agent
              .open({ computer: 'ada', chat: 'chat-1' })
              .pipe(
                Stream.takeUntil(
                  (event) => event._tag === 'Ended' && (ended += 1) === 2,
                ),
              ),
          );
        }),
      ),
    );
    const tags = events.map((event) => event._tag);
    expect(tags[0]).toBe('Started');
    expect(tags).toContain('Text');
    expect(events.find((event) => event._tag === 'ApprovalHeld')).toMatchObject(
      {
        action: 'mark_read',
        input: { id: 'ada' },
        risk: 'warning',
      },
    );
    expect(untilWaiting(events)).toBe(true);
    expect(ran).toEqual([
      { computer: 'ada', action: 'mark_read', input: { id: 'ada' } },
    ]);
    expect(tags).toContain('ApprovalAnswered');
  });

  it('lists its Chats newest first, and offers every Computer its models', async () => {
    const [choices, chats] = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const agent = yield* fakeAgent({
            definition: BooksPlugin,
            computers: COMPUTERS,
            run: () => Effect.void,
            pace: 0,
          });
          yield* Stream.runDrain(
            agent.start({
              computer: 'ada',
              target: 'ada',
              model: MODEL,
              text: 'One',
            }),
          );
          return [yield* agent.choices, yield* agent.chats] as const;
        }),
      ),
    );
    expect(choices[0]).toMatchObject({ id: 'ada', online: true });
    expect(choices[0]!.models.length).toBeGreaterThan(0);
    expect(chats.map(({ title }) => title)).toEqual(['One']);
  });
});

describe('the fields of an input', () => {
  it('are labelled by their schema title, or by their name', () => {
    expect(labelOf('id', markRead.input!.id)).toBe('Book');
    expect(labelOf('dueAt')).toBe('Due at');
    expect(rowsOf(markRead.input, { id: 'ada', extra: true })).toEqual([
      { name: 'id', label: 'Book', value: 'ada' },
      { name: 'extra', label: 'Extra', value: 'Yes' },
    ]);
  });

  it('make an example from the schema when the action gives none', () => {
    const plan = Action.mutation('plan', {
      about: 'Plans something.',
      risk: 'danger',
      input: {
        title: Schema.String,
        count: Schema.Number,
        kind: Schema.Literals(['a', 'b']),
        note: Schema.optionalKey(Schema.String),
      },
      output: Schema.Void,
    });
    expect(plan.example).toBeUndefined();
    expect(exampleOf(plan.input, plan.example)).toEqual({
      title: 'Example title',
      count: 1,
      kind: 'a',
    });
    expect(exampleOf(markRead.input, markRead.example)).toEqual({ id: 'ada' });
  });
});
