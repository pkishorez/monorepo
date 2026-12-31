import { Clock, Deferred, Effect, Fiber, Layer, Queue, Stream } from 'effect';
import {
  CodexError,
  type Answer,
  type Method,
  type InitializeResponse,
  type Params,
  type RequestId,
  type Result,
  type ThreadItem,
  type ThreadStartParams,
  type ThreadStartResponse,
  type Turn,
  type TurnStartParams,
} from '../contract/index.ts';
import { Driver, type Connection, type Message } from '../shared/index.ts';
import type { Reply } from '../../shared/index.ts';
import type { Answers, Recording, Step } from './recordings/index.ts';
import { askedOf, makeSpeaker } from './speaker.ts';

type Terminal = Extract<ThreadItem, { readonly type: 'commandExecution' }>;

export interface Options {
  readonly recordings: Readonly<Record<string, Recording>>;
  readonly answers: Answers;
  /** What answers each prompt, in place of the recording named as it. */
  readonly reply?: Reply;
}

const turnOf = (id: string, status: Turn['status']): Turn => ({
  id,
  clientTurnId: null,
  rootTurnId: id,
  items: [],
  itemsView: 'notLoaded',
  status,
  error: null,
  startedAt: null,
  completedAt: null,
  durationMs: null,
});

const about: InitializeResponse = {
  userAgent:
    'ai-toolkit/0.164.0 (Mac OS 26.0.0; arm64) fake (ai-toolkit; 0.0.0)',
  codexHome: '/fake/.codex',
  platformFamily: 'unix',
  platformOs: 'macos',
};

const choose = (options: Options, params: TurnStartParams) => {
  const first = params.input[0];
  const prompt = first?.type === 'text' ? first.text : '';
  const recording =
    options.recordings[prompt] ?? Object.values(options.recordings)[0];
  return recording === undefined
    ? Effect.fail(
        new CodexError({ message: 'The fake Codex has no recordings' }),
      )
    : Effect.succeed(recording);
};

const isSteerEcho = (step: Message) =>
  step.method === 'item/completed' || step.method === 'item/started'
    ? step.params.item.type === 'userMessage' &&
      step.params.item.clientId !== null
    : false;

const start = (options: Options) => () =>
  Effect.gen(function* () {
    const messages = yield* Queue.unbounded<Message, CodexError>();
    const waiting = new Map<RequestId, Deferred.Deferred<Answer>>();
    let threadId = '';
    let given: Pick<
      ThreadStartParams,
      'config' | 'developerInstructions' | 'cwd'
    > = {};
    let turn:
      | { readonly id: string; readonly replay: Fiber.Fiber<void> }
      | undefined;
    let exited: CodexError | undefined;
    let playing: Fiber.Fiber<void> | undefined;
    const terminals = new Map<string, Terminal>();

    const offer = (message: Message) => {
      if (
        message.method === 'item/started' &&
        message.params.item.type === 'commandExecution'
      )
        terminals.set(message.params.item.id, message.params.item);
      if (message.method === 'item/completed')
        terminals.delete(message.params.item.id);
      if (
        message.method === 'turn/completed' &&
        message.params.threadId === threadId
      )
        turn = undefined;
      return Queue.offer(messages, message);
    };

    const thread = (id: string) =>
      Effect.gen(function* () {
        const answer = options.answers['thread/start'];
        if (answer === undefined)
          return yield* new CodexError({
            message: 'The fake Codex has no thread/start answer',
          });
        threadId = id;
        return {
          ...answer,
          thread: { ...answer.thread, id },
        } satisfies ThreadStartResponse;
      });

    const replay = (recording: Recording, turnId: string) =>
      Effect.gen(function* () {
        const ours = (step: Step) =>
          JSON.parse(
            JSON.stringify(step)
              .replaceAll(recording.thread, threadId)
              .replaceAll(recording.turn, turnId),
          ) as Step;
        const asked: Array<Deferred.Deferred<Answer>> = [];
        for (const next of recording.messages) {
          yield* Effect.yieldNow;
          const step = ours(next);
          if ('exit' in step) {
            exited = new CodexError({ message: step.exit });
            yield* Queue.fail(messages, exited);
            return;
          }
          if ('wait' in step) {
            yield* Effect.sleep(step.wait);
            continue;
          }
          if (isSteerEcho(step)) continue;
          if ('id' in step) {
            const answered = yield* Deferred.make<Answer>();
            waiting.set(step.id, answered);
            asked.push(answered);
            yield* offer(step);
            continue;
          }
          for (const answered of asked.splice(0))
            yield* Deferred.await(answered);
          yield* offer(step);
        }
      });

    const speak = (reply: Reply, params: TurnStartParams, turnId: string) =>
      Effect.gen(function* () {
        const { speaker, finish } = makeSpeaker({
          threadId,
          turnId,
          cwd: given.cwd ?? '/',
          offer,
          ask: (request) =>
            Effect.gen(function* () {
              const answered = yield* Deferred.make<Answer>();
              waiting.set(request.id, answered);
              yield* offer(request);
              return yield* Deferred.await(answered);
            }),
          play: (name) => {
            const recording = options.recordings[name];
            return recording === undefined
              ? Effect.void
              : replay(
                  {
                    ...recording,
                    messages: recording.messages.filter(
                      (step) =>
                        !('method' in step) || step.method !== 'turn/started',
                    ),
                  },
                  turnId,
                );
          },
        });
        yield* Effect.yieldNow;
        yield* offer({
          method: 'turn/started',
          params: { threadId, turn: turnOf(turnId, 'inProgress') },
        });
        const why = yield* reply(askedOf(params, given), speaker).pipe(
          Effect.as(null),
          Effect.catch((error) => Effect.succeed(error)),
        );
        yield* finish;
        if (turn?.id !== turnId) return;
        yield* offer({
          method: 'turn/completed',
          params: {
            threadId,
            turn: {
              ...turnOf(turnId, why === null ? 'completed' : 'failed'),
              error:
                why === null
                  ? null
                  : {
                      message: why,
                      codexErrorInfo: null,
                      additionalDetails: null,
                      misalignment: null,
                    },
            },
          },
        });
      });

    const request = <M extends Method>(
      method: M,
      params: Params<M>,
    ): Effect.Effect<Result<M>, CodexError> =>
      Effect.gen(function* () {
        if (exited !== undefined) return yield* exited;
        switch (method) {
          case 'thread/start':
          case 'thread/fork':
            given = params as Params<'thread/start'>;
            return yield* thread(crypto.randomUUID());
          case 'thread/resume':
            given = params as Params<'thread/resume'>;
            return yield* thread((params as Params<'thread/resume'>).threadId);
          case 'turn/start': {
            const asked = params as Params<'turn/start'>;
            const { reply } = options;
            const recording =
              reply === undefined ? yield* choose(options, asked) : undefined;
            const id = crypto.randomUUID();
            if (playing !== undefined) yield* Fiber.interrupt(playing);
            playing = yield* Effect.forkDetach(
              reply !== undefined
                ? speak(reply, asked, id)
                : recording === undefined
                  ? Effect.void
                  : replay(recording, id),
            );
            turn = { id, replay: playing };
            return { turn: turnOf(id, 'inProgress') };
          }
          case 'turn/steer': {
            const steer = params as Params<'turn/steer'>;
            if (turn === undefined || turn.id !== steer.expectedTurnId)
              return yield* new CodexError({
                message: 'codex: no active turn to steer',
              });
            const item = {
              type: 'userMessage' as const,
              id: crypto.randomUUID(),
              clientId: steer.clientUserMessageId ?? null,
              content: steer.input,
            };
            const where = { threadId, turnId: turn.id };
            yield* offer({
              method: 'item/started',
              params: {
                item,
                ...where,
                startedAtMs: yield* Clock.currentTimeMillis,
              },
            });
            yield* offer({
              method: 'item/completed',
              params: {
                item,
                ...where,
                completedAtMs: yield* Clock.currentTimeMillis,
              },
            });
            return { turnId: turn.id };
          }
          case 'turn/interrupt': {
            const running = turn;
            if (running === undefined) return {};
            turn = undefined;
            yield* Fiber.interrupt(running.replay);
            for (const requestId of waiting.keys())
              yield* offer({
                method: 'serverRequest/resolved',
                params: { threadId, requestId },
              });
            waiting.clear();
            yield* offer({
              method: 'turn/completed',
              params: { threadId, turn: turnOf(running.id, 'interrupted') },
            });
            return {};
          }
          case 'thread/backgroundTerminals/list':
            return {
              data: [...terminals.values()].map((item) => ({
                itemId: item.id,
                processId: item.processId ?? '',
                command: item.command,
                cwd: item.cwd,
                osPid: null,
                cpuPercent: null,
                rssKb: null,
              })),
              nextCursor: null,
            };
          case 'thread/backgroundTerminals/terminate': {
            const { processId } =
              params as Params<'thread/backgroundTerminals/terminate'>;
            const terminal = [...terminals.values()].find(
              (item) => item.processId === processId,
            );
            if (terminal === undefined) return { terminated: false };
            if (playing !== undefined) yield* Fiber.interrupt(playing);
            yield* offer({
              method: 'item/completed',
              params: {
                item: { ...terminal, status: 'failed', exitCode: null },
                threadId,
                turnId: '',
                completedAtMs: yield* Clock.currentTimeMillis,
              },
            });
            return { terminated: true };
          }
          default: {
            const answer = options.answers[method];
            if (answer === undefined)
              return yield* new CodexError({
                message: `The fake Codex has no answer for ${method}`,
              });
            return answer;
          }
        }
      }) as Effect.Effect<Result<M>, CodexError>;

    yield* Effect.addFinalizer(() =>
      playing === undefined ? Effect.void : Fiber.interrupt(playing),
    );

    return {
      request,
      respond: (id, answer) =>
        Effect.suspend(() => {
          const answered = waiting.get(id);
          waiting.delete(id);
          return answered === undefined
            ? Effect.void
            : Deferred.succeed(answered, answer);
        }),
      messages: Stream.fromQueue(messages),
      about: options.answers.initialize ?? about,
    } satisfies Connection;
  });

export const layer = (options: Options) =>
  Layer.succeed(Driver, Driver.of({ start: start(options) }));
