import type { Layer } from 'effect';
import { Effect, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Host, type HostService } from '@kestack/connect-plugin/ui';
import { world } from '../fake.ts';

type ChatEvent = Stream.Success<ReturnType<HostService['agent']['open']>>;

const endedTwice = () => {
  let ended = 0;
  return (event: ChatEvent) => event._tag === 'Ended' && (ended += 1) === 2;
};

describe('the chat in fake mode', () => {
  it(
    'has an agent ready, streams a reply, holds a Card and runs it once approved',
    { timeout: 20_000 },
    async () => {
      const { choices, events } = await Effect.runPromise(
        Effect.scoped(
          Effect.gen(function* () {
            const { agent } = yield* Host;
            const choices = yield* agent.choices;
            const ready = choices.find(
              ({ online, models }) => online && models.length > 0,
            );
            if (ready === undefined) return { choices, events: [] };
            const first = yield* Stream.runCollect(
              agent.start({
                computer: ready.id,
                target: ready.id,
                model: ready.models[0]!,
                text: 'What can you do here?',
              }),
            );
            const held = first.find((event) => event._tag === 'ApprovalHeld');
            if (held?._tag !== 'ApprovalHeld')
              return { choices, events: [...first] };
            yield* agent.respond({
              computer: ready.id,
              chat: 'chat-1',
              approval: held.approval,
              approve: true,
            });
            const events = yield* Stream.runCollect(
              agent
                .open({ computer: ready.id, chat: 'chat-1' })
                .pipe(Stream.takeUntil(endedTwice())),
            );
            return { choices, events: [...events] };
          }).pipe(Effect.provide(world.layer as Layer.Layer<Host>)),
        ),
      );
      expect(choices.some(({ models }) => models.length > 0)).toBe(true);
      const tags = events.map((event) => event._tag);
      expect(tags.filter((tag) => tag === 'Text').length).toBeGreaterThan(1);
      expect(tags).toContain('ApprovalHeld');
      expect(tags).toContain('ApprovalAnswered');
      expect(
        events.some(
          (event) =>
            event._tag === 'ToolUse' &&
            event.call.endsWith('-run') &&
            event.state === 'done',
        ),
      ).toBe(true);
      expect(events.at(-1)).toMatchObject({
        _tag: 'Ended',
        outcome: 'completed',
      });
    },
  );
});
