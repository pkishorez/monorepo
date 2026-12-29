import { Cause, Clock, Effect, Stream } from 'effect';
import { interrupted } from '@kestack/ai-toolkit/agent';
import type { AgentError, StartInput } from '@kestack/ai-toolkit/agent';
import type { Data } from '@kestack/ai-toolkit/projection';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { AppKeys } from '../../../../../services/app-keys/contract/index.ts';
import {
  AssistantData,
  NotKept,
} from '../../../../../services/assistant-data/contract/index.ts';
import type { AgentRecord } from '../../../../../services/assistant-data/contract/index.ts';
import { CodingAgents } from '../../../../../services/coding-agents/contract/index.ts';
import type { LiveAgent } from '../../../../../services/coding-agents/contract/index.ts';
import { isAtRest } from '../../shared/index.ts';
import type { ChatShape } from './shape.ts';
import {
  allUnsent,
  instructionsFor,
  isAsked,
  isInterrupted,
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
        : Effect.catch(say(model.chatId, event), ({ message }) =>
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
      (yield* new NotKept({ message: 'The agent of this chat was removed.' }))
    );
  });

const inputFor = (
  self: Self,
  { model, effort }: AgentRecord,
  prompt: string,
): Effect.Effect<StartInput, never, AppKeys | CodingAgents> =>
  Effect.gen(function* () {
    const {
      model: { chatId, connect },
      props: { computers },
    } = yield* self.get;
    const key = yield* (yield* AppKeys).forChat(chatId);
    return {
      cwd: (yield* CodingAgents).userHome,
      prompt,
      setup: {
        defaults: 'user',
        instructions: instructionsFor(computers),
        mcp: {
          connect: {
            url: `${connect}${toolsPath(chatId)}`,
            headers: { authorization: `Bearer ${key}` },
            callTimeout: AS_LONG_AS_A_USER_TAKES,
          },
        },
      },
      policy: { level: 'full' },
      model: {
        ...(model === null ? {} : { id: model }),
        ...(effort === null ? {} : { effort }),
      },
    };
  });

const sayNotBegun = (
  self: Self,
  harness: LiveAgent['harness'],
  prompt: string,
  ended: Extract<Data, { readonly type: 'ended' }>,
) =>
  Effect.gen(function* () {
    const { model, props } = yield* self.get;
    const { say } = yield* AssistantData;
    const run = crypto.randomUUID();
    const at = yield* Clock.currentTimeMillis;
    const asked: Data = { type: 'prompted', prompt, images: [] };
    yield* Effect.forEach([asked, ended], (data) =>
      say(model.chatId, {
        type: 'record',
        session: props.session?.session ?? model.chatId,
        run,
        at,
        harness,
        version: null,
        data,
      }),
    );
  });

const follow = (self: Self, live: LiveAgent) =>
  Stream.runForEach(live.events, (event) =>
    Effect.gen(function* () {
      if (event.type === 'session')
        return yield* self.send({
          _tag: 'SessionHeard',
          session: event,
          at: yield* Clock.currentTimeMillis,
        });
      const { model } = yield* self.get;
      yield* (yield* AssistantData).say(model.chatId, event);
      if (event.data.type === 'prompted' && event.run !== null)
        yield* self.send({ _tag: 'Prompted', run: event.run });
    }),
  );

const hand = (
  self: Self,
  live: LiveAgent,
  input: StartInput,
  session: string | null,
  stops: number,
) =>
  Effect.gen(function* () {
    const begun = yield* Effect.raceFirst(
      Effect.result(
        session === null ? live.start(input) : live.send({ ...input, session }),
      ),
      Effect.as(
        self.until(({ model }) => model.stops > stops),
        null,
      ),
    );
    if (begun === null) {
      yield* sayNotBegun(self, live.harness, input.prompt, {
        type: 'ended',
        status: 'cancelled',
      });
      return session;
    }
    if (begun._tag === 'Failure') {
      yield* sayNotBegun(self, live.harness, input.prompt, {
        type: 'ended',
        status: 'failed',
        error: whyOf(begun.failure),
      });
      return session;
    }
    const { run } = begun.success;
    yield* self.until(({ model }) => model.prompted === run);
    return begun.success.session;
  });

const begin = (self: Self, promptId: string) =>
  Effect.gen(function* () {
    yield* self.send({ _tag: 'Begun', promptId });
    yield* self.until(({ model }) => model.begun.includes(promptId));
  });

const takeTurns = (self: Self, live: LiveAgent, opened: AgentRecord) =>
  Effect.gen(function* () {
    let session = (yield* self.get).props.session?.session ?? null;
    while (true) {
      const now = yield* self.until(isAsked);
      const { stops, stopped, replies } = now.model;
      const [answer] = replies;
      const prompt = unsent(now);
      if (stops > stopped) {
        if (session !== null)
          yield* live
            .cancel(session)
            .pipe(Effect.timeout(PATIENCE), Effect.ignore);
        yield* Effect.forEach(allUnsent(now), ({ promptId, text }) =>
          Effect.gen(function* () {
            yield* sayNotBegun(self, live.harness, text, {
              type: 'ended',
              status: 'cancelled',
            });
            yield* begin(self, promptId);
          }),
        );
        yield* self.send({ _tag: 'Stopped', stops });
        yield* self.until(({ model }) => model.stopped >= stops);
      } else if (answer !== undefined) {
        if (session !== null)
          yield* live
            .respond(session, answer.request, answer.reply)
            .pipe(Effect.timeout(PATIENCE), Effect.ignore);
        yield* self.send({ _tag: 'Answered', request: answer.request });
        yield* self.until(({ model }) => !model.replies.includes(answer));
      } else if (prompt !== undefined) {
        const agent = yield* agentOf(self);
        if (agent.home !== opened.home) {
          const next = yield* self.until(
            (here) => isAtRest(here.props.session) || isInterrupted(here),
          );
          if (isAtRest(next.props.session)) return;
          continue;
        }
        session = yield* hand(
          self,
          live,
          yield* inputFor(self, agent, prompt.text),
          session,
          stops,
        );
        yield* begin(self, prompt.promptId);
      }
    }
  });

const talkOnce = (self: Self) =>
  Effect.gen(function* () {
    yield* self.until(isAsked);
    const agent = yield* agentOf(self);
    const live = yield* (yield* CodingAgents).open(agent);
    yield* Effect.raceFirst(
      Effect.andThen(follow(self, live), Effect.never),
      takeTurns(self, live, agent),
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
      yield* self.send({ _tag: 'AnswerAsked', request, reply });
      yield* self.until(
        ({ model }) => !model.replies.some((one) => one.request === request),
      );
    }),
} satisfies OperationsOf<typeof ChatShape>;
