import {
  Clock,
  Deferred,
  Effect,
  Fiber,
  Queue,
  Semaphore,
  Stream,
  SubscriptionRef,
} from 'effect';
import type { Scope } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { Failed, NoRequest, NoSession } from '@kestack/ai-toolkit/agent';
import { project } from '@kestack/ai-toolkit/projection';
import type {
  Data,
  Event,
  Question,
  Reply,
  Session,
} from '@kestack/ai-toolkit/projection';
import type { StartInput } from '@kestack/ai-toolkit/agent';
import { askTool, askTools } from '@kestack/connect-contracts/mcp';
import { Fake } from '@kestack/kabuki/fake';
import type { LiveAgent } from '../contract/index.ts';
import type { State } from './state.ts';

const harness = 'claude';

const NOT_READY = {
  NotInstalled: 'Claude Code is not installed',
  SignedOut: 'Claude is not signed in. Sign in with it in a terminal.',
} as const;

const whyNotReady = ({ homes }: State, home: string) => {
  const status = homes[home]?.status ?? ({ _tag: 'SignedOut' } as const);
  if (status._tag === 'Ready') return null;
  return status._tag === 'Failed' ? status.why : NOT_READY[status._tag];
};

const colorAsked = (request: string) => ({
  toolName: 'AskUserQuestion',
  input: {
    questions: [
      {
        question: 'Which color?',
        header: 'Color',
        multiSelect: false,
        options: [
          { label: 'Red', description: 'A warm one' },
          { label: 'Blue', description: 'A cool one' },
        ],
      },
    ],
  },
  options: { requestId: request, toolUseID: `${request}-call` },
});

const wordsOf = (reply: Reply) =>
  Object.values(reply ?? {})
    .flatMap(({ choices, text }) => [...choices, ...(text ? [text] : [])])
    .join(', ') || 'nothing';

const USE = /^Use (\S+)(?: (\{.*\}))?$/;

const CONNECT = 'connect';

const RECALL = 'What do you remember?';

const recalled = ({ setup }: StartInput) =>
  (setup?.instructions?.split('memoryId:\n')[1] ?? 'Nothing.')
    .split('\n')
    .map((line) => line.replace(/^- | \([^(]*\)$/g, ''))
    .join(' ');

const used = ({ setup }: StartInput, name: string, args: string) =>
  Effect.gen(function* () {
    const server = setup?.mcp?.[CONNECT];
    if (server === undefined || !('url' in server)) return 'I have no tools.';
    const address = {
      url: server.url,
      key: server.headers?.['authorization']?.replace('Bearer ', '') ?? '',
    };
    const tool = (yield* askTools(address)).find((one) => one.name === name);
    if (tool === undefined) return `I have no ${name}.`;
    const { content } = yield* askTool(address, tool, JSON.parse(args));
    return content
      .flatMap((part) => (part.type === 'text' ? [part.text] : []))
      .join('\n');
  }).pipe(
    Effect.catch(({ message }) => Effect.succeed(message)),
    Effect.provide(FetchHttpClient.layer),
  );

interface Talk {
  readonly id: string;
  readonly turn: Semaphore.Semaphore;
  readonly answers: Map<string, Deferred.Deferred<Reply>>;
  fiber: Fiber.Fiber<void> | undefined;
}

export const pretendAgent = (
  state: SubscriptionRef.SubscriptionRef<State>,
  home: string,
): Effect.Effect<LiveAgent, never, Scope.Scope> =>
  Effect.gen(function* () {
    const scope = yield* Effect.scope;
    const events = yield* Queue.unbounded<Event>();
    const talks = new Map<string, Talk>();

    const say = (session: string, run: string, data: Data) =>
      Effect.flatMap(Clock.currentTimeMillis, (at) =>
        Queue.offer(events, {
          type: 'record',
          session,
          run,
          at,
          harness,
          version: null,
          data,
        }),
      );

    const show = (
      session: string,
      status: Session['status'],
      questions: ReadonlyArray<Question> = [],
    ) =>
      Queue.offer(events, {
        type: 'session',
        session,
        harness,
        status,
        queued: 0,
        questions,
        jobs: [],
      });

    const ask = (talk: Talk, run: string) =>
      Effect.gen(function* () {
        const request = crypto.randomUUID();
        const answer = yield* Deferred.make<Reply>();
        talk.answers.set(request, answer);
        const data: Data = {
          type: 'asked',
          request,
          agent: null,
          native: colorAsked(request),
        };
        const drawn = project({
          id: request,
          record: {
            type: 'record',
            session: talk.id,
            run,
            at: 0,
            harness,
            version: null,
            data,
          },
        });
        yield* say(talk.id, run, data);
        yield* show(
          talk.id,
          'waiting',
          drawn?.parts.filter((part) => part.type === 'question') ?? [],
        );
        const reply = yield* Deferred.await(answer);
        yield* say(talk.id, run, { type: 'answered', request, reply });
        yield* show(talk.id, 'working');
        return `You chose ${wordsOf(reply)}. `;
      });

    const use = (
      talk: Talk,
      run: string,
      input: StartInput,
      [, name = '', args = '{}']: ReadonlyArray<string | undefined>,
    ) =>
      Effect.gen(function* () {
        const id = crypto.randomUUID();
        const tell = (type: 'assistant' | 'user', part: object) =>
          say(talk.id, run, {
            type: 'raw',
            record: {
              type,
              message: { id, role: type, content: [part] },
              parent_tool_use_id: null,
              session_id: talk.id,
              uuid: crypto.randomUUID(),
            },
          });
        yield* tell('assistant', {
          type: 'tool_use',
          id,
          name: `mcp__${CONNECT}__${name}`,
          input: JSON.parse(args),
        });
        const result = yield* used(input, name, args);
        yield* tell('user', {
          type: 'tool_result',
          tool_use_id: id,
          content: result,
        });
        return result;
      });

    const reply = (talk: Talk, run: string, input: StartInput) =>
      Effect.gen(function* () {
        const { prompt } = input;
        const asked = USE.exec(prompt);
        const { asksFirst } = yield* SubscriptionRef.get(state);
        yield* SubscriptionRef.update(state, (now) => ({
          ...now,
          asksFirst: false,
        }));
        const first = `${asksFirst ? yield* ask(talk, run) : ''}${asked === null ? 'You said: ' : ''}`;
        const said = prompt === RECALL ? recalled(input) : prompt;
        const last =
          asked === null ? said : yield* use(talk, run, input, asked);
        const text = (offset: number, words: string) =>
          say(talk.id, run, {
            type: 'text',
            block: run,
            channel: 'text',
            agent: null,
            offset,
            text: words,
          });
        yield* text(0, first);
        const now = yield* Fake.until(
          state,
          (seen) => !seen.repliesHeld || whyNotReady(seen, home) !== null,
        );
        const error = whyNotReady(now, home);
        if (error === null) yield* text(first.length, last);
        yield* say(talk.id, run, {
          type: 'ended',
          ...(error === null
            ? { status: 'completed' }
            : { status: 'failed', error }),
        });
      }).pipe(
        Effect.onInterrupt(() =>
          say(talk.id, run, { type: 'ended', status: 'cancelled' }),
        ),
        Effect.ensuring(show(talk.id, 'idle')),
      );

    const begin = (talk: Talk, input: StartInput) =>
      Effect.gen(function* () {
        const { prompt } = input;
        const now = yield* Fake.until(state, ({ startsHeld }) => !startsHeld);
        const message = whyNotReady(now, home);
        if (message !== null) return yield* new Failed({ message });
        const run = crypto.randomUUID();
        talks.set(talk.id, talk);
        yield* say(talk.id, run, { type: 'started', by: 'user' });
        yield* say(talk.id, run, { type: 'prompted', prompt, images: [] });
        yield* show(talk.id, 'working');
        talk.fiber = yield* Effect.forkIn(
          Effect.asVoid(talk.turn.withPermit(reply(talk, run, input))),
          scope,
        );
        return { session: talk.id, run };
      });

    const newTalk = (id: string): Talk => ({
      id,
      turn: Semaphore.makeUnsafe(1),
      answers: new Map(),
      fiber: undefined,
    });

    return {
      harness,
      events: Stream.fromQueue(events),
      start: (input) => begin(newTalk(crypto.randomUUID()), input),
      send: ({ session, ...input }) =>
        begin(talks.get(session) ?? newTalk(session), input),
      respond: (session, request, answer) =>
        Effect.gen(function* () {
          const asked = talks.get(session)?.answers.get(request);
          if (asked === undefined)
            return yield* new NoRequest({ session, request });
          talks.get(session)?.answers.delete(request);
          yield* Deferred.succeed(asked, answer);
        }),
      cancel: (session) =>
        Effect.gen(function* () {
          const fiber = talks.get(session)?.fiber;
          if (fiber === undefined) return yield* new NoSession({ session });
          yield* Fiber.interrupt(fiber);
        }),
      close: (session) =>
        Effect.gen(function* () {
          const fiber = talks.get(session)?.fiber;
          if (fiber !== undefined) yield* Fiber.interrupt(fiber);
          talks.delete(session);
          yield* show(session, 'stopped');
        }),
    };
  });
