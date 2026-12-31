import { Effect, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { makeAntigravity } from '../../harness/antigravity/fake/index.ts';
import { makeClaude } from '../../harness/claude/fake/index.ts';
import { makeCodex } from '../../harness/codex/fake/index.ts';
import type { Reply as Replying } from '../../harness/shared/index.ts';
import type { Event, Part } from '../../projection/index.ts';
import { project } from '../../projection/index.ts';
import { makeAgent } from '../index.ts';

const HARNESSES = {
  claude: (reply: Replying) => Effect.flatMap(makeClaude({ reply }), makeAgent),
  codex: (reply: Replying) => Effect.flatMap(makeCodex({ reply }), makeAgent),
  antigravity: (reply: Replying) =>
    Effect.flatMap(makeAntigravity({ reply }), makeAgent),
};

const SETUP = {
  instructions: 'Be brief.',
  mcp: { connect: { url: 'http://connect/mcp', headers: { key: 'k' } } },
};

const partsOf = (events: ReadonlyArray<Event>): ReadonlyArray<Part> =>
  events.flatMap((event, id) =>
    event.type === 'record'
      ? (project({ id: String(id), record: event })?.parts ?? [])
      : [],
  );

const endOf = (events: ReadonlyArray<Event>) =>
  events.flatMap((event) =>
    event.type === 'record' && event.data.type === 'ended' ? [event.data] : [],
  )[0];

const played = (
  harness: keyof typeof HARNESSES,
  reply: Replying,
  act: 'answer' | 'skip' | 'cancel' = 'answer',
) =>
  Effect.gen(function* () {
    const agent = yield* HARNESSES[harness](reply);
    const { session } = yield* agent.start({
      cwd: '/',
      prompt: 'Hello',
      setup: SETUP,
    });
    return yield* agent.events.pipe(
      Stream.tap((event) => {
        if (event.type !== 'record') return Effect.void;
        if (act === 'cancel' && event.data.type === 'text')
          return agent.cancel(session);
        if (event.data.type !== 'asked') return Effect.void;
        const [question] = partsOf([event]);
        const item = question?.type === 'question' ? question.items[0] : null;
        const blue = item?.choices.find(({ label }) => label === 'Blue');
        return agent.respond(
          session,
          event.data.request,
          act === 'skip' || item == null
            ? null
            : { [item.id]: { choices: [blue?.id ?? ''] } },
        );
      }),
      Stream.takeUntil(
        (event) => event.type === 'record' && event.data.type === 'ended',
      ),
      Stream.runCollect,
    );
  }).pipe(Effect.scoped, Effect.runPromise);

describe.each(['claude', 'codex', 'antigravity'] as const)(
  'a %s that answers with a reply',
  (harness) => {
    it('is told what it was given, writes, uses tools and hears the answer', async () => {
      const heard: Array<unknown> = [];
      const events = await played(harness, (asked, speaker) =>
        Effect.gen(function* () {
          heard.push(asked);
          yield* speaker.says('Looking');
          yield* speaker.uses(
            { command: 'ls' },
            Effect.succeed({ text: 'todos.db' }),
          );
          yield* speaker.uses(
            { server: 'connect', tool: 'add', args: { title: 'Tea' } },
            Effect.succeed({ text: 'No such App', isError: true }),
          );
          heard.push(yield* speaker.asks('Which color?', ['Red', 'Blue']));
          yield* speaker.says('Done');
        }),
      );
      expect(heard).toEqual([{ prompt: 'Hello', ...SETUP }, 'Blue']);
      const parts = partsOf(events);
      const texts = parts.flatMap((part) =>
        part.type === 'text' ? [part.text] : [],
      );
      expect(texts).toContain('Looking');
      expect(texts).toContain('Done');
      expect(
        parts.filter((part) => part.type === 'tool').map(({ kind }) => kind),
      ).toContain('command');
      expect(
        parts.flatMap((part) => (part.type === 'result' ? [part.error] : [])),
      ).toEqual(expect.arrayContaining([false, true]));
      expect(endOf(events)).toMatchObject({ status: 'completed' });
    });

    it('hears nothing when the question is skipped', async () => {
      const heard: Array<unknown> = [];
      await played(
        harness,
        (_, speaker) =>
          Effect.map(
            speaker.asks('Which color?', ['Red', 'Blue']),
            (chosen) => {
              heard.push(chosen);
            },
          ),
        'skip',
      );
      expect(heard).toEqual([null]);
    });

    it('says why it failed', async () => {
      const events = await played(harness, () => Effect.fail('Out of credits'));
      expect(endOf(events)).toMatchObject({
        status: 'failed',
        error: expect.stringContaining('Out of credits'),
      });
    });

    it('stops in the middle of its reply', async () => {
      const events = await played(
        harness,
        (_, speaker) => Effect.andThen(speaker.says('One'), Effect.never),
        'cancel',
      );
      expect(endOf(events)).toMatchObject({ status: 'cancelled' });
    });
  },
);
