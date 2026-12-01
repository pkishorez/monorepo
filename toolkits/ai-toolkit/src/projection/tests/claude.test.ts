import { describe, expect, it } from '@effect/vitest';
import { Deferred, Effect, Stream } from 'effect';
import { Claude, type Out } from '../../harness/claude/contract/index.ts';
import {
  layer,
  type Recording,
  recordings,
} from '../../harness/claude/fake/index.ts';
import { claude, join, type Reply } from '../index.ts';
import subagent from './fixtures/claude-subagent.json' with { type: 'json' };
import { entriesOf, partsOf, shape } from './shape.ts';

const fake = Effect.provide(
  layer({
    linger: '10 millis',
    recordings: [...recordings, subagent as unknown as Recording],
  }),
);

const run = (prompt: string, reply: Reply = null) =>
  Effect.gen(function* () {
    const service = yield* Claude;
    let id = '';
    const outs = yield* service
      .create({ cwd: '/tmp/claude-fake', prompt })
      .pipe(
        Stream.tap((out) => {
          if (out._tag === 'Started') id = out.id;
          if (out._tag !== 'Requested') return Effect.void;
          const answer = claude.answer(out.request, reply);
          return answer === undefined
            ? Effect.void
            : service
                .respond(id, claude.requestId(out.request), answer)
                .pipe(Effect.orDie);
        }),
        Stream.runCollect,
      );
    return claude.project(entriesOf([...outs]), { session: id });
  }).pipe(fake);

const steered = Effect.gen(function* () {
  const service = yield* Claude;
  const cwd = '/tmp/claude-fake';
  let id = '';
  const outs = yield* service.create({ cwd, prompt: 'permission' }).pipe(
    Stream.tap((out) =>
      Effect.gen(function* () {
        if (out._tag === 'Started') id = out.id;
        if (out._tag !== 'Requested') return;
        const joined = yield* Deferred.make<void>();
        yield* service
          .send({ id, cwd, prompt: 'And BANANA.', mode: 'steer' })
          .pipe(
            Stream.tap(() => Deferred.succeed(joined, undefined)),
            Stream.runDrain,
            Effect.forkDetach,
          );
        yield* Deferred.await(joined);
        const answer = claude.answer(out.request, {
          decision: { choices: ['allow'] },
        });
        if (answer !== undefined)
          yield* service.respond(id, claude.requestId(out.request), answer);
      }).pipe(Effect.orDie),
    ),
    Stream.runCollect,
  );
  return claude.project(entriesOf([...outs]), { session: id });
}).pipe(fake);

describe('the Claude projector', () => {
  it.live('projects a plain Run to its reply and its end', () =>
    Effect.gen(function* () {
      const messages = yield* run('create');
      expect(shape(messages)).toEqual([
        'assistant text',
        'system end:completed context',
      ]);
      const [end, context] = messages.at(-1)?.parts ?? [];
      expect(end).toMatchObject({
        type: 'end',
        usage: { input: expect.any(Number) },
      });
      expect(context).toMatchObject({
        type: 'context',
        size: expect.any(Number),
      });
      expect(messages[0]?.id).toMatch(/^r\d+$/);
    }),
  );

  it.live('asks for a permission and goes on once allowed', () =>
    Effect.gen(function* () {
      const messages = yield* run('permission', {
        decision: { choices: ['allow'] },
      });
      expect(shape(messages)).toEqual([
        'assistant tool:edit',
        'assistant question:approval',
        'tool result',
        'assistant text',
        'system end:completed context',
      ]);
      const [tool] = partsOf(messages, 'tool');
      expect(tool).toMatchObject({
        kind: 'edit',
        files: [
          {
            op: 'write',
            after: 'hi',
            path: expect.stringMatching(/note\.txt$/),
          },
        ],
      });
      const [question] = partsOf(messages, 'question');
      expect(question?.call).toBe(tool?.id);
      expect(question?.items[0]?.choices.map((choice) => choice.id)).toEqual([
        'allow',
        'always',
        'deny',
      ]);
      expect(partsOf(messages, 'result')[0]?.call).toBe(tool?.id);
    }),
  );

  it.live('asks a question the person answers by choice', () =>
    Effect.gen(function* () {
      const question = 'Pick a color: red or blue?';
      const messages = yield* run('question', {
        [question]: { choices: ['Blue'] },
      });
      const [tool] = partsOf(messages, 'tool');
      expect(tool).toMatchObject({ kind: 'question', title: question });
      const [asked] = partsOf(messages, 'question');
      expect(asked).toMatchObject({
        kind: 'question',
        items: [{ id: question, header: 'Color pick', other: true }],
      });
      expect(asked?.items[0]?.choices.map((choice) => choice.label)).toEqual([
        'Red',
        'Blue',
      ]);
    }),
  );

  it('answers a question with every choice and the typed words', () => {
    const answer = claude.answer(
      {
        toolName: 'AskUserQuestion',
        input: {
          questions: [{ question: 'Which?', options: [{ label: 'A' }] }],
        },
        options: { toolUseID: 't', requestId: 'q' },
      },
      { 'Which?': { choices: ['A'], text: 'and B' } },
    );
    expect(answer).toEqual({
      behavior: 'allow',
      updatedInput: {
        questions: [{ question: 'Which?', options: [{ label: 'A' }] }],
        answers: { 'Which?': 'A, and B' },
      },
    });
  });

  it.live('shows a steer where Claude took it', () =>
    Effect.gen(function* () {
      const messages = yield* steered;
      expect(shape(messages)).toEqual([
        'assistant tool:edit',
        'assistant question:approval',
        'user prompt',
        'tool result',
        'assistant text',
        'system end:completed context',
      ]);
      expect(partsOf(messages, 'prompt')[0]).toMatchObject({
        text: 'And BANANA.',
        steered: true,
      });
    }),
  );

  it.live('ends a cancelled Run cancelled', () =>
    Effect.gen(function* () {
      const messages = yield* run('cancel');
      expect(shape(messages).at(-1)).toMatch(/^system end:/);
      expect(partsOf(messages, 'result')[0]?.error).toBe(true);
    }),
  );

  it.live("nests a sub-agent's work under the call that started it", () =>
    Effect.gen(function* () {
      const messages = yield* run('subagent');
      expect(shape(messages)).toEqual([
        'assistant tool:agent',
        'user@ prompt',
        'assistant@ tool:agent',
        'tool@ result',
        'tool result',
        'assistant text',
        'system end:completed context',
      ]);
      const [call] = partsOf(messages, 'tool');
      expect(call).toMatchObject({ kind: 'agent', agent: call?.id });
      const nested = messages.filter((message) => message.agent === call?.id);
      expect(nested).toHaveLength(3);
      expect(partsOf(messages, 'result').at(-1)?.call).toBe(call?.id);
    }),
  );

  it('keeps streamed text until its whole block comes, even across pages', () => {
    const delta = (text: string): Out =>
      ({
        _tag: 'Record',
        record: {
          type: 'stream_event',
          event: {
            type: 'content_block_delta',
            index: 0,
            delta: { type: 'text_delta', text },
          },
          parent_tool_use_id: null,
          uuid: crypto.randomUUID(),
          session_id: 's',
        },
      }) as Out;
    const whole = {
      _tag: 'Record',
      record: {
        type: 'assistant',
        message: { content: [{ type: 'text', text: 'Hello there' }] },
        parent_tool_use_id: null,
        uuid: crypto.randomUUID(),
        session_id: 's',
      },
    } as unknown as Out;
    const records = [delta('Hel'), delta('lo'), delta(' there'), whole];
    const entries = entriesOf(records);
    const streaming = claude.project(entries.slice(0, 3), { session: 's' });
    expect(streaming).toEqual([
      {
        id: 'r0',
        at: 0,
        agent: null,
        role: 'assistant',
        parts: [{ type: 'chunk', channel: 'text', text: 'Hello there' }],
      },
    ]);
    const older = claude.project(entries.slice(0, 2), { session: 's' });
    const newer = claude.project(entries.slice(2), { session: 's' });
    expect(join([...older, ...newer]).map((message) => message.parts)).toEqual([
      [{ type: 'text', text: 'Hello there' }],
    ]);
    expect(claude.isDelta(records[0] as Out)).toBe(true);
    expect(claude.isDelta(whole)).toBe(false);
  });
});
