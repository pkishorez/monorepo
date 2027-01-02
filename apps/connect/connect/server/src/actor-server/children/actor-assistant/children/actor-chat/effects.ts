import { Cause, Clock, Effect, Equal, Stream } from 'effect';
import { Accounts } from '@kestack/ai-toolkit/accounts';
import { interrupted } from '@kestack/ai-toolkit/agent';
import type {
  AgentError,
  AgentService,
  StartInput,
} from '@kestack/ai-toolkit/agent';
import type { Data } from '@kestack/ai-toolkit/projection';
import type { ChatPrompt } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { AppKeys } from '../../../../../services/app-keys/contract/index.ts';
import {
  AssistantData,
  NotKept,
} from '../../../../../services/assistant-data/contract/index.ts';
import { Folders } from '../../../../../services/folders/contract/index.ts';
import { UploadFiles } from '../../../../../services/upload-files/contract/index.ts';
import type { ChatShape } from './shape.ts';
import {
  allUnsent,
  instructionsFor,
  isAsked,
  isInterrupted,
  isReplying,
  isToClose,
  nextTaken,
  runsWith,
  toolsPath,
  unsent,
} from './shared/index.ts';

type Self = SelfOf<typeof ChatShape>;

const PATIENCE = '20 seconds';
const AS_LONG_AS_A_USER_TAKES = '1 day';

const whyOf = (error: AgentError) =>
  error._tag === 'Failed'
    ? error.message
    : 'The agent has forgotten this chat. Start a new one.';

export const recover = (self: Self) =>
  Effect.gen(function* () {
    const { model, props } = yield* self.get;
    const { say } = yield* AssistantData;
    const at = yield* Clock.currentTimeMillis;
    const events = props.session === null ? [] : interrupted(props.session, at);
    yield* Effect.forEach(events, (event) =>
      event.type === 'session'
        ? self.send({ _tag: 'SessionHeard', session: event, at })
        : Effect.catch(say(model.chatId, event, null), ({ message }) =>
            Effect.logWarning(message),
          ),
    );
    yield* self.send({ _tag: 'Recovered' });
  });

const agentOf = (self: Self) =>
  Effect.gen(function* () {
    const { props } = yield* self.get;
    const agents = yield* (yield* AssistantData).agents;
    return (
      agents.find(
        ({ agentId, removedAt }) =>
          agentId === props.agentId && removedAt === null,
      ) ??
      (yield* new NotKept({ message: 'The account of this chat was removed.' }))
    );
  });

const inputFor = (
  self: Self,
  { text, files }: ChatPrompt,
  runs: ReturnType<typeof runsWith>,
): Effect.Effect<
  StartInput,
  NotKept,
  AppKeys | AssistantData | Folders | UploadFiles
> =>
  Effect.gen(function* () {
    const {
      model: { chatId, connect },
      props: { computers },
    } = yield* self.get;
    const key = yield* (yield* AppKeys).forChat(chatId);
    const memories = yield* (yield* AssistantData).memories;
    return {
      cwd: (yield* Folders).home,
      ...(yield* (yield* UploadFiles).forAgent(chatId, { text, files })),
      setup: {
        defaults: 'none',
        instructions: instructionsFor({
          computers,
          memories: memories
            .filter(({ removedAt }) => removedAt === null)
            .toSorted((one, other) => one.addedAt - other.addedAt),
        }),
        mcp: {
          connect: {
            url: `${connect}${toolsPath(chatId)}`,
            headers: { authorization: `Bearer ${key}` },
            callTimeout: AS_LONG_AS_A_USER_TAKES,
          },
        },
      },
      policy: { level: 'full' },
      ...runs,
    };
  });

const sayNotBegun = (
  self: Self,
  harness: AgentService['harness'],
  prompt: ChatPrompt,
  ended: Extract<Data, { readonly type: 'ended' }>,
) =>
  Effect.gen(function* () {
    const { model, props } = yield* self.get;
    const { say } = yield* AssistantData;
    const run = crypto.randomUUID();
    const at = yield* Clock.currentTimeMillis;
    const asked: Data = { type: 'prompted', prompt: prompt.text, images: [] };
    yield* Effect.forEach([asked, ended], (data) =>
      say(
        model.chatId,
        {
          type: 'record',
          session: props.session?.session ?? model.chatId,
          run,
          at,
          harness,
          version: null,
          data,
        },
        data === asked ? prompt : null,
      ),
    );
  });

const follow = (self: Self, live: AgentService) =>
  Stream.runForEach(live.events, (event) =>
    Effect.gen(function* () {
      if (event.type === 'session')
        return yield* self.send({
          _tag: 'SessionHeard',
          session: event,
          at: yield* Clock.currentTimeMillis,
        });
      const here = yield* self.get;
      const isTaken =
        event.data.type === 'prompted' || event.data.type === 'steered';
      yield* (yield* AssistantData).say(
        here.model.chatId,
        event,
        isTaken ? (nextTaken(here) ?? null) : null,
      );
      if (isTaken) yield* self.send({ _tag: 'Taken' });
    }),
  );

const begin = (self: Self, promptId: string) =>
  Effect.gen(function* () {
    yield* self.send({ _tag: 'Begun', promptId });
    yield* self.until(({ model }) => model.begun.includes(promptId));
  });

const hand = (
  self: Self,
  live: AgentService,
  input: StartInput,
  prompt: ChatPrompt,
  session: string | null,
  stops: number,
) =>
  Effect.gen(function* () {
    const { promptId } = prompt;
    yield* self.send({ _tag: 'Handed', promptId });
    yield* self.until((here) => unsent(here)?.promptId !== promptId);
    const begun = yield* Effect.raceFirst(
      Effect.result(
        session === null
          ? live.start(input)
          : live.send({ ...input, session, mode: 'steer' }),
      ),
      Effect.as(
        self.until(
          ({ model, props }) => model.stops > stops || props.isArchived,
        ),
        null,
      ),
    );
    if (begun === null) {
      yield* sayNotBegun(self, live.harness, prompt, {
        type: 'ended',
        status: 'cancelled',
      });
      yield* begin(self, promptId);
      return session;
    }
    if (begun._tag === 'Failure') {
      yield* sayNotBegun(self, live.harness, prompt, {
        type: 'ended',
        status: 'failed',
        error: whyOf(begun.failure),
      });
      yield* begin(self, promptId);
      return session;
    }
    return begun.success.session;
  });

const sayCancelled = (
  self: Self,
  live: AgentService,
  prompts: ReadonlyArray<ChatPrompt>,
) =>
  Effect.forEach(prompts, (one) =>
    Effect.gen(function* () {
      yield* sayNotBegun(self, live.harness, one, {
        type: 'ended',
        status: 'cancelled',
      });
      yield* begin(self, one.promptId);
    }),
  );

const takeTurns = (self: Self, live: AgentService) =>
  Effect.gen(function* () {
    let session = (yield* self.get).props.session?.session ?? null;
    let using: ReturnType<typeof runsWith> | null = null;
    while (true) {
      const now = yield* self.until(isAsked);
      const { stops, stopped, replies } = now.model;
      const [answer] = replies;
      const prompt = unsent(now);
      if (isToClose(now)) {
        if (session !== null)
          yield* live
            .close(session)
            .pipe(Effect.timeout(PATIENCE), Effect.ignore);
        yield* sayCancelled(self, live, allUnsent(now));
        yield* self
          .until((here) => !isToClose(here))
          .pipe(Effect.timeout(PATIENCE), Effect.ignore);
      } else if (stops > stopped) {
        if (session !== null)
          yield* live
            .cancel(session)
            .pipe(Effect.timeout(PATIENCE), Effect.ignore);
        yield* sayCancelled(self, live, allUnsent(now));
        yield* self.send({ _tag: 'Stopped', stops });
        yield* self.until(({ model }) => model.stopped >= stops);
      } else if (answer !== undefined) {
        const isTaken =
          session !== null &&
          (yield* live.respond(session, answer.request, answer.reply).pipe(
            Effect.timeout(PATIENCE),
            Effect.as(true),
            Effect.catch(() => Effect.succeed(false)),
          ));
        yield* self.send({
          _tag: 'Answered',
          request: answer.request,
          isTaken,
        });
        yield* self.until(({ model }) => !model.replies.includes(answer));
      } else if (prompt !== undefined) {
        const isOther =
          using !== null && !Equal.equals(using, runsWith(now.props.settings));
        if (isOther) {
          const isElse = (here: Parameters<typeof unsent>[0]) =>
            isInterrupted(here) || unsent(here)?.promptId !== prompt.promptId;
          const next = yield* self.until(
            (here) => isElse(here) || !isReplying(here),
          );
          if (isElse(next)) continue;
        }
        using = runsWith((yield* self.get).props.settings);
        session =
          (yield* hand(
            self,
            live,
            yield* inputFor(self, prompt, using),
            prompt,
            session,
            stops,
          )) ?? session;
      }
    }
  });

const talkOnce = (self: Self) =>
  Effect.gen(function* () {
    yield* self.until(isAsked);
    const agent = yield* agentOf(self);
    const live = yield* (yield* Accounts).open(agent);
    yield* Effect.raceFirst(
      Effect.andThen(follow(self, live), Effect.never),
      takeTurns(self, live),
    );
  }).pipe(Effect.scoped);

export const talk = (self: Self) =>
  Effect.forever(talkOnce(self)).pipe(
    Effect.catchCause((cause) => {
      const error = Cause.squash(cause);
      return Effect.andThen(
        Effect.logWarning('A chat broke', cause),
        self.send({
          _tag: 'TalkBroke',
          why: error instanceof NotKept ? error.message : 'The agent broke.',
        }),
      );
    }),
  );

export const operations = {
  stop: (self) =>
    Effect.gen(function* () {
      const { stops } = (yield* self.get).model;
      yield* self.send({ _tag: 'StopAsked' });
      yield* self.until(({ model }) => model.stopped > stops);
    }),
  answer: (self, { request, reply }) =>
    Effect.gen(function* () {
      const { model, props } = yield* self.until(
        ({ state }) => state._tag === 'Ready',
      );
      if (model.taken.includes(request)) return true;
      if (!props.session?.questions.some((one) => one.request === request))
        return false;
      yield* self.send({ _tag: 'AnswerAsked', request, reply });
      const after = yield* self.until(
        ({ model }) => !model.replies.some((one) => one.request === request),
      );
      return after.model.taken.includes(request);
    }),
} satisfies OperationsOf<typeof ChatShape>;
