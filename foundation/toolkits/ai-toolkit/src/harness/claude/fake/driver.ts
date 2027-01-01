import type {
  Options,
  SDKMessage,
  SDKResultMessage,
  SDKUserMessage,
} from '@anthropic-ai/claude-agent-sdk';
import { Cause, Deferred, Effect, Layer, Queue, Stream } from 'effect';
import { ClaudeError } from '../contract/index.js';
import {
  ClaudeDriver,
  type Connection,
  type Driver,
  type Sessions,
} from '../shared/index.js';
import type { Reply } from '../../shared/index.ts';
import type {
  Answers,
  RecordingEntry,
  Recording,
  RequestEntry,
} from './recordings/index.js';
import { askedOf, makeSpeaker } from './speaker.ts';

type Tasks = Extract<
  SDKMessage,
  { readonly subtype: 'background_tasks_changed' }
>['tasks'];

const textOf = (message: SDKUserMessage): string => {
  const content = message.message.content;
  return typeof content === 'string'
    ? content
    : content
        .flatMap((block) => (block.type === 'text' ? [block.text] : []))
        .join('');
};

const cancelledResult = (
  result: SDKResultMessage,
  uuids: ReadonlyArray<string>,
): SDKResultMessage => ({
  ...result,
  subtype: 'error_during_execution',
  is_error: true,
  errors: [],
  user_message_uuids: [...uuids],
});

const resultOf = (recording: Recording): SDKResultMessage | undefined =>
  recording.entries.flatMap((entry) =>
    'message' in entry && entry.message.type === 'result'
      ? [entry.message]
      : [],
  )[0];

const sessions: Sessions = {
  listSessions: async () => [],
  getSessionInfo: async () => undefined,
  getSessionMessages: async () => [],
  listSubagents: async () => [],
  getSubagentMessages: async () => [],
  renameSession: async () => undefined,
  tagSession: async () => undefined,
  deleteSession: async () => undefined,
};

interface Given {
  readonly recordings: ReadonlyArray<Recording>;
  readonly answers: Answers;
  readonly reply?: Reply;
}

export const fakeDriver = ({ recordings, answers, reply }: Given): Driver => ({
  open: (options: Options) =>
    Effect.gen(function* () {
      const sessionId =
        options.sessionId ?? options.resume ?? crypto.randomUUID();
      const out = yield* Queue.unbounded<
        SDKMessage,
        ClaudeError | Cause.Done
      >();
      const writes = yield* Queue.unbounded<SDKUserMessage>();
      let abort: AbortController | undefined;
      let interrupted = false;
      let stopped = Deferred.makeUnsafe<void>();
      const stop = () => {
        interrupted = true;
        Deferred.doneUnsafe(stopped, Effect.void);
      };
      let tasks: Tasks = [];

      const emit = (message: SDKMessage) => {
        if (
          message.type === 'system' &&
          message.subtype === 'background_tasks_changed'
        )
          tasks = message.tasks;
        Queue.offerUnsafe(out, message);
      };

      const fresh = <M extends SDKMessage>(message: M): M => ({
        ...message,
        uuid: crypto.randomUUID(),
        session_id: sessionId,
      });

      const named = (name: string) =>
        recordings.find((recording) => recording.name === name);

      const requested = <A>(
        ask: (signal: AbortSignal) => Promise<A> | undefined,
      ) =>
        Effect.promise(async () => {
          const controller = new AbortController();
          abort = controller;
          const answer = await ask(controller.signal);
          abort = undefined;
          return answer;
        });

      const replay = (prompt: SDKUserMessage) =>
        Effect.gen(function* () {
          const first = prompt.uuid ?? crypto.randomUUID();
          const uuids: Array<string> = [first];
          let isReplying = true;
          interrupted = false;
          stopped = Deferred.makeUnsafe<void>();
          const text = textOf(prompt);
          const recording = named(text) ?? recordings[0];

          const steer = Effect.map(Queue.clear(writes), (steers) => {
            for (const message of steers) {
              const uuid = message.uuid ?? crypto.randomUUID();
              uuids.push(uuid);
              Queue.offerUnsafe(out, {
                ...message,
                uuid,
                session_id: sessionId,
                isReplay: true,
              });
            }
          });

          const tell = (message: SDKMessage) => {
            if (message.type === 'system' && message.subtype === 'init')
              isReplying = true;
            if (message.type === 'result' && uuids.length > 0) {
              isReplying = false;
              Queue.offerUnsafe(out, {
                ...fresh(message),
                user_message_uuids: [...uuids],
                user_message_uuid: uuids.at(-1) ?? '',
              });
              uuids.length = 0;
            } else if (message.type === 'result') {
              isReplying = false;
              emit(fresh(message));
            } else if (message.type === 'user' && 'isReplay' in message)
              Queue.offerUnsafe(out, { ...fresh(message), uuid: first });
            else emit(fresh(message));
          };

          const ask = ({
            toolName,
            input,
            options: how,
          }: RequestEntry['request']) =>
            requested((signal) =>
              options.canUseTool?.(toolName, input, { ...how, signal }),
            );

          const playEach = (entries: ReadonlyArray<RecordingEntry>) =>
            Effect.gen(function* () {
              for (const entry of entries) {
                if (isReplying) yield* steer;
                if (interrupted) return;
                if ('exit' in entry) {
                  Queue.failCauseUnsafe(
                    out,
                    Cause.fail(new ClaudeError({ message: entry.exit })),
                  );
                  return yield* Effect.never;
                }
                if ('wait' in entry) yield* Effect.sleep(entry.wait);
                else if ('request' in entry) yield* ask(entry.request);
                else if ('elicitation' in entry) {
                  const { request, requestId } = entry.elicitation;
                  yield* requested((signal) =>
                    options.onElicitation?.(request, { requestId, signal }),
                  );
                } else {
                  tell(entry.message);
                  yield* Effect.yieldNow;
                }
              }
            });

          const result = [recording, ...recordings].flatMap((one) =>
            one === undefined ? [] : (resultOf(one) ?? []),
          )[0];

          const speak = (reply: Reply) =>
            Effect.gen(function* () {
              const { speaker, finish } = makeSpeaker({
                model: options.model ?? 'claude',
                play: playEach,
                ask,
                recorded: (name) => named(name)?.entries ?? [],
              });
              const why = yield* reply(askedOf(text, options), speaker).pipe(
                Effect.as(null),
                Effect.catch((error) => Effect.succeed(error)),
              );
              yield* finish;
              if (!isReplying || result?.subtype !== 'success') return;
              yield* playEach([
                {
                  message: {
                    ...result,
                    is_error: why !== null,
                    result: why ?? '',
                  },
                },
              ]);
            });

          yield* Effect.raceFirst(
            reply === undefined
              ? playEach(recording?.entries ?? [])
              : speak(reply),
            Deferred.await(stopped),
          );
          if (interrupted && isReplying && result !== undefined)
            Queue.offerUnsafe(out, fresh(cancelledResult(result, uuids)));
        });

      yield* Queue.take(writes).pipe(
        Effect.flatMap(replay),
        Effect.forever,
        Effect.forkScoped,
      );

      const connection: Connection = {
        messages: Stream.fromQueue(out),
        write: (message) => Queue.offerUnsafe(writes, message),
        control: {
          initializationResult: async () => answers.initialization,
          getContextUsage: async () => answers.contextUsage,
          mcpServerStatus: async () => [...answers.mcpServerStatus],
          setModel: async () => undefined,
          setPermissionMode: async () => undefined,
          applyFlagSettings: async () => undefined,
          interrupt: async () => {
            Effect.runSync(Queue.clear(writes));
            abort?.abort();
            stop();
          },
          usage: async () => answers.usage,
          stopTask: async (id) => {
            if (!tasks.some((task) => task.task_id === id)) return;
            stop();
            emit(
              fresh({
                type: 'system',
                subtype: 'task_notification',
                task_id: id,
                status: 'stopped',
                output_file: '',
                summary: 'Stopped',
                uuid: crypto.randomUUID(),
                session_id: sessionId,
              }),
            );
            emit(
              fresh({
                type: 'system',
                subtype: 'background_tasks_changed',
                tasks: tasks.filter((task) => task.task_id !== id),
                uuid: crypto.randomUUID(),
                session_id: sessionId,
              }),
            );
          },
        },
      };
      return connection;
    }),
  scratch: Effect.succeed('/tmp/ai-toolkit-claude-scratch'),
  sessions,
});

export const layerFake = (given: Given) =>
  Layer.succeed(ClaudeDriver, fakeDriver(given));
