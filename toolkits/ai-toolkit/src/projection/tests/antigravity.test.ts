import type { ContentBlock } from '@agentclientprotocol/sdk/unstable';
import { describe, expect, it } from '@effect/vitest';
import { Deferred, Effect, Stream } from 'effect';
import { Antigravity } from '../../harness/antigravity/contract/index.ts';
import { layer } from '../../harness/antigravity/fake/index.ts';
import { antigravity, type Reply } from '../index.ts';
import { entriesOf, partsOf, shape } from './shape.ts';

const fake = Effect.provide(layer({ linger: '10 millis', pace: '1 millis' }));

const text = (value: string): Array<ContentBlock> => [
  { type: 'text', text: value },
];

const run = (name: string, reply: Reply = null, steer?: string) =>
  Effect.gen(function* () {
    const service = yield* Antigravity;
    let id = '';
    const outs = yield* service
      .run({ session: { cwd: '/tmp', mcpServers: [] }, prompt: text(name) })
      .pipe(
        Stream.tap((out) =>
          Effect.gen(function* () {
            if (out._tag === 'Started') id = out.session;
            if (out._tag !== 'Requested') return;
            if (steer !== undefined) {
              const joined = yield* Deferred.make<void>();
              yield* service
                .send({
                  session: { sessionId: id, cwd: '/tmp' },
                  prompt: text(steer),
                  mode: 'steer',
                })
                .pipe(
                  Stream.tap(() => Deferred.succeed(joined, undefined)),
                  Stream.runDrain,
                  Effect.forkDetach,
                );
              yield* Deferred.await(joined);
            }
            yield* service.respond(
              id,
              out.request.id,
              antigravity.answer(out.request, reply) ?? {
                outcome: { outcome: 'cancelled' },
              },
            );
          }).pipe(Effect.orDie),
        ),
        Stream.runCollect,
      );
    return antigravity.project(entriesOf([...outs]), { session: id });
  }).pipe(fake);

describe('the Antigravity projector', () => {
  it.live(
    'projects a plain Run to its reply, the context used and its end',
    () =>
      Effect.gen(function* () {
        const messages = yield* run('create');
        expect(shape(messages)).toEqual([
          'system context',
          'assistant chunk:text',
          'system context',
          'system end:completed',
        ]);
        expect(partsOf(messages, 'chunk')[0]?.text).toBe('hi');
        expect(partsOf(messages, 'end')[0]?.usage).toMatchObject({
          input: expect.any(Number),
          output: expect.any(Number),
        });
      }),
  );

  it.live('asks to run a command and runs it once allowed', () =>
    Effect.gen(function* () {
      const messages = yield* run('permission', {
        decision: { choices: ['allow'] },
      });
      expect(shape(messages)).toEqual([
        'system context',
        'assistant tool:command',
        'assistant question:approval',
        'tool result',
        'assistant chunk:text',
        'system context',
        'system end:completed',
      ]);
      const [tool] = partsOf(messages, 'tool');
      expect(tool).toMatchObject({
        kind: 'command',
        command: 'touch made.txt',
        title: 'touch made.txt',
      });
      const [question] = partsOf(messages, 'question');
      expect(question).toMatchObject({ call: tool?.id, kind: 'approval' });
      expect(question?.items[0]?.choices).toEqual([
        { id: 'allow', label: 'Allow' },
        { id: 'deny', label: 'Deny' },
      ]);
      expect(partsOf(messages, 'result')[0]).toMatchObject({
        call: tool?.id,
        error: false,
        output: expect.stringContaining('exited with code 0'),
      });
    }),
  );

  it.live('asks a question as a form and answers it by choice', () =>
    Effect.gen(function* () {
      const messages = yield* run('question', { q1: { choices: ['2'] } });
      const [tool] = partsOf(messages, 'tool');
      expect(tool).toMatchObject({
        kind: 'question',
        items: [{ text: 'What is your favourite colour?' }],
      });
      const [question] = partsOf(messages, 'question');
      expect(question).toMatchObject({
        call: tool?.id,
        kind: 'question',
        title: 'What is your favourite colour?',
        items: [
          {
            id: 'q1',
            other: true,
            choices: [
              { id: '1', label: '(Recommended) Red' },
              { id: '2', label: 'Blue' },
            ],
          },
        ],
      });
    }),
  );

  it('answers a form with the choice and the typed words', () => {
    const request = {
      method: 'elicitation/create' as const,
      id: 3,
      params: {
        sessionId: 's',
        toolCallId: 'c',
        mode: 'form' as const,
        message: 'The agent has a question.',
        requestedSchema: {
          type: 'object' as const,
          properties: {
            q1: { type: 'string', oneOf: [{ const: '1', title: 'Red' }] },
            q1_other: { type: 'string', title: 'Other' },
          },
        },
      },
    };
    expect(
      antigravity.answer(request, { q1: { choices: ['1'], text: 'crimson' } }),
    ).toEqual({ action: 'accept', content: { q1: '1', q1_other: 'crimson' } });
    expect(antigravity.answer(request, null)).toEqual({ action: 'decline' });
  });

  it.live('shows a steer where agy took it', () =>
    Effect.gen(function* () {
      const messages = yield* run(
        'steer',
        { decision: { choices: ['allow'] } },
        'steered',
      );
      expect(partsOf(messages, 'prompt')).toEqual([
        { type: 'prompt', text: 'steered', images: [], steered: true },
      ]);
    }),
  );
});
