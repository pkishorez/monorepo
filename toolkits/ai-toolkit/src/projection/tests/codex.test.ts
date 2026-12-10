import { describe, expect, it } from '@effect/vitest';
import { Deferred, Effect, Stream } from 'effect';
import {
  Codex,
  type Out,
  type ServerRequest,
} from '../../harness/codex/contract/index.ts';
import {
  layer,
  type Recording,
  recordings,
} from '../../harness/codex/fake/index.ts';
import { codex, type Reply } from '../index.ts';
import subagent from './fixtures/codex-subagent.json' with { type: 'json' };
import { entriesOf, partsOf, shape } from './shape.ts';

const fake = Effect.provide(
  layer({
    linger: '10 millis',
    recordings: { ...recordings, subagent: subagent as unknown as Recording },
  }),
);

const turn = (text: string) => ({
  input: [{ type: 'text' as const, text, text_elements: [] }],
});

const run = (name: string, reply: Reply = null, steer?: string) =>
  Effect.gen(function* () {
    const service = yield* Codex;
    let id = '';
    const outs = yield* service.run({ turn: turn(name) }).pipe(
      Stream.tap((out) =>
        Effect.gen(function* () {
          if (out._tag === 'Started') id = out.session;
          if (out._tag !== 'Requested') return;
          if (steer !== undefined) {
            const took = yield* Deferred.make<void>();
            yield* service
              .send({ session: id, turn: turn(steer), mode: 'steer' })
              .pipe(
                Stream.tap((one) =>
                  one._tag === 'Steered'
                    ? Deferred.succeed(took, undefined)
                    : Effect.void,
                ),
                Stream.runDrain,
                Effect.forkDetach,
              );
            yield* Deferred.await(took);
          }
          const answer = codex.answer(out.request, reply);
          if (answer !== undefined)
            yield* service.respond(id, out.request.id, answer);
        }).pipe(Effect.orDie),
      ),
      Stream.runCollect,
    );
    return codex.project(entriesOf([...outs]), { session: id });
  }).pipe(fake);

const accept: Reply = { decision: { choices: ['accept'] } };

describe('the Codex projector', () => {
  it.live(
    'projects a plain Run to its reply, the context used and its end',
    () =>
      Effect.gen(function* () {
        const messages = yield* run('create');
        expect(shape(messages)).toEqual([
          'assistant text',
          'system context',
          'system end:completed',
        ]);
        const [text] = partsOf(messages, 'text');
        expect(text?.stream).toEqual(expect.any(String));
        expect(partsOf(messages, 'context')[0]).toMatchObject({
          size: expect.any(Number),
        });
      }),
  );

  it.live('asks to run a command and runs it once allowed', () =>
    Effect.gen(function* () {
      const messages = yield* run('approval', accept);
      expect(shape(messages)).toEqual([
        'assistant text',
        'assistant tool:command',
        'assistant question:approval',
        'tool result',
        'system context',
        'assistant text',
        'system context',
        'system end:completed',
      ]);
      const [tool] = partsOf(messages, 'tool');
      expect(tool).toMatchObject({
        kind: 'command',
        command: 'touch made.txt',
      });
      const [question] = partsOf(messages, 'question');
      expect(question).toMatchObject({
        call: tool?.id,
        title: 'Run touch made.txt?',
      });
      expect(question?.items[0]?.choices.map((choice) => choice.id)).toEqual([
        'accept',
        'acceptForSession',
        'acceptWithExecpolicyAmendment',
        'decline',
        'cancel',
      ]);
      expect(partsOf(messages, 'result')[0]).toMatchObject({
        call: tool?.id,
        error: false,
      });
    }),
  );

  it.live('shows a steer where Codex took it', () =>
    Effect.gen(function* () {
      const messages = yield* run('approval', accept, 'Also say STEERED.');
      const prompts = partsOf(messages, 'prompt');
      expect(prompts).toEqual([
        {
          type: 'prompt',
          text: 'Also say STEERED.',
          images: [],
          steered: true,
        },
      ]);
    }),
  );

  it.live('ends a cancelled Run cancelled', () =>
    Effect.gen(function* () {
      const service = yield* Codex;
      let id = '';
      const outs = yield* service.run({ turn: turn('cancel') }).pipe(
        Stream.tap((out) => {
          if (out._tag === 'Started') id = out.session;
          return out._tag === 'Record' &&
            out.record.method === 'item/started' &&
            out.record.params.item.type === 'commandExecution'
            ? service.cancel(id).pipe(Effect.orDie)
            : Effect.void;
        }),
        Stream.runCollect,
      );
      const messages = codex.project(entriesOf([...outs]), { session: id });
      expect(shape(messages).at(-1)).toBe('system end:cancelled');
    }).pipe(fake),
  );

  it.live("nests a sub-agent's thread under the call that spawned it", () =>
    Effect.gen(function* () {
      const messages = yield* run('subagent');
      const spawned = partsOf(messages, 'result').find(
        (result) => result.agent !== undefined,
      );
      const call = partsOf(messages, 'tool').find(
        (tool) => tool.id === spawned?.call,
      );
      expect(call).toMatchObject({ kind: 'agent', prompt: expect.any(String) });
      const nested = messages.filter(
        (message) => message.agent === spawned?.agent,
      );
      expect(shape(nested)).toEqual([
        'user@ prompt',
        'assistant@ tool:command',
        'tool@ result',
        'system@ context',
        'assistant@ text',
        'system@ context',
        'system@ end:completed',
      ]);
      expect(
        messages.filter((message) => message.agent === null).length,
      ).toBeGreaterThan(0);
    }),
  );

  it('asks a question with choices and free words, and answers it', () => {
    const request = {
      method: 'item/tool/requestUserInput',
      id: 7,
      params: {
        threadId: 's',
        turnId: 't',
        itemId: 'i',
        isBlocking: true,
        questions: [
          {
            id: 'color',
            header: 'Color',
            question: 'Which color?',
            isOther: true,
            isSecret: false,
            options: [{ label: 'Red', description: 'warm' }],
          },
        ],
      },
    } as unknown as ServerRequest;
    const [message] = codex.project(
      entriesOf<Out>([{ _tag: 'Requested', request } as Out]),
      { session: 's' },
    );
    expect(message?.parts[0]).toMatchObject({
      type: 'question',
      request: '7',
      call: 'i',
      kind: 'question',
      title: 'Which color?',
      items: [{ id: 'color', other: true, choices: [{ id: 'Red' }] }],
    });
    expect(
      codex.answer(request, { color: { choices: ['Red'], text: 'mostly' } }),
    ).toEqual({ answers: { color: { answers: ['Red', 'mostly'] } } });
    expect(codex.answer(request, null)).toEqual({ answers: {} });
  });
});
