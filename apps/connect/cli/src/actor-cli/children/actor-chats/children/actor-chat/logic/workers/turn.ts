import { Clock, Effect, Stream } from 'effect';
import type { AgentService } from '@kestack/ai-toolkit/agent';
import type { SelfOf } from '@kestack/kabuki/types';
import { Agents } from '../../../../../../../services/agents/contract/index.js';
import { Chats } from '../../../../../../../services/chats/contract/index.js';
import { Door } from '../../../../../../../services/door/contract/index.js';
import { type ChatShape, systemFor } from '../shared/index.js';
import { decide, nativeFor, streamedOf } from './agent.js';
import { makeGate } from './gate.js';
import { atOf, reported } from './reach.js';

const BATCH = { words: 40, every: '2 seconds' } as const;

const CANCEL_GRACE = '10 seconds';

type ChatSelf = SelfOf<typeof ChatShape>;

const inputOf = (
  self: ChatSelf,
  prompt: string,
  url: string,
  headers: Readonly<Record<string, string>>,
) =>
  Effect.gen(function* () {
    const chats = yield* Chats;
    const { model } = yield* self.get;
    const kept = model.kept!;
    return {
      cwd: yield* chats.work(model.plugin, model.chat),
      prompt,
      model: {
        id: kept.model.model,
        ...(kept.model.effort === undefined
          ? {}
          : { effort: kept.model.effort }),
      },
      policy: { level: 'ask' as const },
      native: nativeFor(kept.model.provider),
      stream: BATCH,
      setup: {
        defaults: 'none' as const,
        mcp: { [Door.SERVER]: { url, headers } },
        instructions: systemFor({
          plugin: model.plugin,
          target: kept.target,
          here: kept.target === model.computerId,
          skill: kept.skill,
          learnings: yield* chats.learnings(model.plugin),
          now: yield* Clock.currentTimeMillis,
        }),
      },
    };
  });

export const turn = (self: ChatSelf) => {
  let harness: AgentService | null = null;
  let session: string | null = null;
  const work = Effect.gen(function* () {
    const { model, state } = yield* self.get;
    if (state._tag !== 'Running' && state._tag !== 'Cancelling') return;
    const kept = model.kept!;
    session = kept.session;
    const agent = yield* (yield* Agents).agent(kept.model.provider);
    harness = agent;
    const gate = yield* makeGate({
      plugin: model.plugin,
      chat: model.chat,
      at: atOf(self),
      hold: (approval) => self.send({ _tag: 'ApprovalHeld', approval }),
      note: (text, at) => self.send({ _tag: 'Noted', text, at }),
    });
    const opened = yield* (yield* Door).open(gate);
    const input = yield* inputOf(
      self,
      state.prompt,
      opened.url,
      opened.headers,
    );
    const run =
      session === null ? agent.run(input) : agent.send({ ...input, session });
    yield* Stream.runForEach(run, (entry) =>
      Effect.gen(function* () {
        session = entry.session;
        yield* self.send(streamedOf(entry));
        if (entry.event._tag === 'Requested')
          yield* decide(agent, entry.session, entry.event.request);
      }),
    );
  });
  const stopping = self
    .until(({ state }) => state._tag === 'Cancelling')
    .pipe(
      Effect.andThen(
        Effect.suspend(() =>
          harness === null || session === null
            ? Effect.void
            : Effect.andThen(
                Effect.ignore(harness.cancel(session)),
                Effect.sleep(CANCEL_GRACE),
              ),
        ),
      ),
    );
  return Effect.raceFirst(work, stopping).pipe(
    Effect.scoped,
    Effect.andThen(Clock.currentTimeMillis),
    Effect.flatMap((at) => self.send({ _tag: 'TurnEnded', at })),
    reported((why, at) => self.send({ _tag: 'TurnFailed', why, at })),
  );
};
