import {
  Clock,
  Effect,
  Fiber,
  type Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import type {
  ChatEvent,
  ChatInfo,
  ChoicesComputer,
  ModelChoice,
  ToolInput,
} from '@kestack/connect-plugin-contract/shared';
import { HostRefused } from '@kestack/connect-host-contract';
import type {
  AnyAction,
  AnyDefinition,
} from '@kestack/connect-plugin-contract';
import { exampleOf, valueText } from '../../../shared/index.js';
import type { AgentHost } from '../contract/index.js';

export interface FakeAgentComputer {
  readonly id: string;
  readonly name: string;
  readonly online: boolean;
}

export interface FakeAgentOptions {
  readonly definition: AnyDefinition;
  readonly computers: Effect.Effect<ReadonlyArray<FakeAgentComputer>>;
  readonly run: (
    computer: string,
    action: string,
    input: unknown,
  ) => Effect.Effect<unknown, unknown>;
  readonly pace?: number;
  readonly away?: Stream.Stream<string | null>;
}

export const FAKE_MODELS: ReadonlyArray<ModelChoice> = [
  { provider: 'claude', model: 'claude-sonnet-4-5', effort: 'medium' },
  { provider: 'claude', model: 'claude-opus-4-5', effort: 'high' },
  { provider: 'codex', model: 'gpt-5-codex', effort: 'medium' },
];

interface Kept {
  info: ChatInfo;
  readonly events: SubscriptionRef.SubscriptionRef<ReadonlyArray<ChatEvent>>;
  turn: Fiber.Fiber<void> | null;
  readonly held: Map<
    string,
    { readonly action: string; readonly input: ToolInput }
  >;
}

const refused = (why: string) => new HostRefused({ why });

const ends = (event: ChatEvent) =>
  event._tag === 'Ended' || event._tag === 'Failed';

const isHeldMutation = (action: AnyAction) =>
  action._tag === 'Action' &&
  action.kind === 'mutation' &&
  action.risk !== 'safe' &&
  action.for === 'both';

const isQuery = (action: AnyAction) =>
  action._tag === 'Action' && action.kind === 'query' && action.for !== 'rpc';

const words = (text: string) => text.match(/\S+\s*/g) ?? [];

const firstSentence = (text: string) =>
  /^[^.!?]*[.!?]?/.exec(text)?.[0] ?? text;

const NAMES = ['title', 'topic', 'name'] as const;

const nameOf = (result: object): string | null => {
  for (const key of NAMES) {
    const value = (result as Record<string, unknown>)[key];
    if (typeof value === 'string' && value !== '') return value;
  }
  return null;
};

const resultText = (result: unknown) => {
  if (result === undefined || result === null) return 'It is done.';
  if (typeof result !== 'object') return `It is done: ${valueText(result)}`;
  const name = nameOf(result);
  return name === null ? 'It is done.' : `Done: “${name}”.`;
};

export const fakeAgent = (
  options: FakeAgentOptions,
): Effect.Effect<AgentHost, never, Scope.Scope> =>
  Effect.gen(function* () {
    const { definition, computers, run } = options;
    const pace = options.pace ?? 24;
    const away = options.away ?? Stream.make(null);
    const reached = <A>(work: Effect.Effect<A, HostRefused>) =>
      Effect.flatMap(Stream.runHead(away), (why) =>
        why._tag === 'Some' && why.value !== null
          ? Effect.fail(refused(why.value))
          : work,
      );
    const dropped = away.pipe(
      Stream.filter((why) => why !== null),
      Stream.take(1),
      Stream.flatMap((why) => Stream.fail(refused(why))),
    );
    const reachedStream = <A>(work: Stream.Stream<A, HostRefused>) =>
      Stream.unwrap(
        reached(
          Effect.succeed(Stream.merge(work, dropped, { haltStrategy: 'left' })),
        ),
      );
    const scope = yield* Effect.scope;
    const chats = new Map<string, Kept>();
    let made = 0;
    let proposed = 0;

    const keyOf = (computer: string, chat: string) => `${computer}:${chat}`;

    const find = (computer: string, chat: string) => {
      const kept = chats.get(keyOf(computer, chat));
      return kept === undefined
        ? Effect.fail(refused(`No chat ${chat} on ${computer}`))
        : Effect.succeed(kept);
    };

    const add = (kept: Kept, event: ChatEvent) =>
      Effect.andThen(
        SubscriptionRef.update(kept.events, (now) => [...now, event]),
        Effect.sync(() => {
          kept.info = { ...kept.info, updatedAt: event.at };
        }),
      );

    const now = Clock.currentTimeMillis;

    const status = (kept: Kept, to: ChatInfo['status']) =>
      Effect.sync(() => {
        kept.info = { ...kept.info, status: to };
      });

    const say = (kept: Kept, block: string, text: string) =>
      Effect.gen(function* () {
        let offset = 0;
        for (const word of words(text)) {
          yield* Effect.sleep(pace);
          yield* add(kept, {
            _tag: 'Text',
            block,
            channel: 'text',
            offset,
            text: word,
            at: yield* now,
          });
          offset += word.length;
        }
      });

    const tool = (
      kept: Kept,
      call: string,
      action: string,
      work: Effect.Effect<unknown, unknown>,
    ) =>
      Effect.gen(function* () {
        yield* add(kept, {
          _tag: 'ToolUse',
          call,
          title: action,
          action,
          state: 'running',
          at: yield* now,
        });
        const outcome = yield* Effect.result(
          Effect.catchDefect(work, (defect) => Effect.fail(defect)),
        );
        yield* add(kept, {
          _tag: 'ToolUse',
          call,
          title: action,
          action,
          state: outcome._tag === 'Success' ? 'done' : 'failed',
          at: yield* now,
        });
        return outcome;
      });

    const ended = (kept: Kept, outcome: 'completed' | 'waiting') =>
      Effect.gen(function* () {
        yield* add(kept, { _tag: 'Ended', outcome, at: yield* now });
        yield* status(kept, outcome === 'waiting' ? 'waiting' : 'done');
      });

    const turnOf = (kept: Kept, work: Effect.Effect<void>) =>
      Effect.gen(function* () {
        kept.turn?.interruptUnsafe();
        yield* status(kept, 'running');
        kept.turn = yield* Effect.forkIn(
          Effect.ensuring(
            work,
            Effect.sync(() => {
              kept.turn = null;
            }),
          ),
          scope,
        );
      });

    const propose = (kept: Kept) =>
      Effect.gen(function* () {
        const candidates = definition.actions.filter(isHeldMutation);
        const query = definition.actions.find(isQuery);
        const turn = (made += 1);
        if (query !== undefined && query._tag === 'Action')
          yield* tool(
            kept,
            `call-${turn}-look`,
            query.name,
            Effect.sleep(pace * 6),
          );
        const chosen = candidates[proposed % Math.max(candidates.length, 1)];
        proposed += 1;
        if (chosen === undefined || chosen._tag !== 'Action') {
          yield* say(
            kept,
            `reply-${turn}-none`,
            'There is nothing here I would change without you.',
          );
          return yield* ended(kept, 'completed');
        }
        yield* say(
          kept,
          `reply-${turn}-offer`,
          chosen.risk === 'danger'
            ? `I can ${chosen.name.replaceAll('_', ' ')}. It can’t be undone, so it waits for you.`
            : `I can ${chosen.name.replaceAll('_', ' ')} now. Approve it and I’ll go ahead.`,
        );
        const approval = `approval-${turn}`;
        const input = exampleOf(chosen.input, chosen.example) as ToolInput;
        kept.held.set(approval, { action: chosen.name, input });
        yield* add(kept, {
          _tag: 'ApprovalHeld',
          approval,
          call: `call-${turn}`,
          action: chosen.name,
          input,
          risk: chosen.risk === 'danger' ? 'danger' : 'warning',
          at: yield* now,
        });
        yield* ended(kept, 'waiting');
      });

    const reply = (kept: Kept, first: boolean) =>
      Effect.gen(function* () {
        yield* say(
          kept,
          `reply-${(made += 1)}`,
          first
            ? `Happy to help with ${definition.title}. ${firstSentence(definition.about)}`
            : 'Got it. Let me look again.',
        );
        yield* propose(kept);
      });

    const follow = (kept: Kept, from: number, untilEnd: boolean) =>
      Stream.suspend(() => {
        let seen = from;
        const fresh = SubscriptionRef.changes(kept.events).pipe(
          Stream.flatMap((events) => {
            const next = events.slice(seen);
            seen = events.length;
            return Stream.fromIterable(next);
          }),
        );
        return untilEnd ? fresh.pipe(Stream.takeUntil(ends)) : fresh;
      });

    const sizeOf = (kept: Kept) =>
      Effect.map(SubscriptionRef.get(kept.events), (events) => events.length);

    const agent: AgentHost = {
      choices: reached(
        Effect.map(computers, (each) =>
          each.map(({ id, name, online }): ChoicesComputer => ({
            id,
            name,
            online,
            tooOld: false,
            models: FAKE_MODELS,
          })),
        ),
      ),
      chats: reached(
        Effect.sync(() =>
          [...chats.values()]
            .map(({ info }) => info)
            .sort((a, b) => b.updatedAt - a.updatedAt)
            .slice(0, 2),
        ),
      ),
      start: ({ computer, target, model, text }) =>
        reachedStream(
          Stream.unwrap(
            Effect.gen(function* () {
              const at = yield* now;
              const id = `chat-${chats.size + 1}`;
              const kept: Kept = {
                info: {
                  id,
                  plugin: definition.name,
                  computer,
                  target,
                  model,
                  title: text.slice(0, 60),
                  status: 'running',
                  startedAt: at,
                  updatedAt: at,
                  tokens: { input: 0, output: 0 },
                },
                events: yield* SubscriptionRef.make<ReadonlyArray<ChatEvent>>(
                  [],
                ),
                turn: null,
                held: new Map(),
              };
              chats.set(keyOf(computer, id), kept);
              yield* add(kept, {
                _tag: 'Started',
                chat: id,
                computer,
                target,
                model,
                at,
              });
              yield* add(kept, { _tag: 'Prompted', text, at });
              yield* turnOf(kept, reply(kept, true));
              return follow(kept, 0, true);
            }),
          ),
        ),
      send: ({ computer, chat, text, model }) =>
        reachedStream(
          Stream.unwrap(
            Effect.gen(function* () {
              const kept = yield* find(computer, chat);
              if (model !== undefined) kept.info = { ...kept.info, model };
              const from = yield* sizeOf(kept);
              yield* add(kept, { _tag: 'Prompted', text, at: yield* now });
              yield* turnOf(kept, reply(kept, false));
              return follow(kept, from, true);
            }),
          ),
        ),
      open: ({ computer, chat }) =>
        reachedStream(
          Stream.unwrap(
            Effect.map(find(computer, chat), (kept) => follow(kept, 0, false)),
          ),
        ),
      respond: ({ computer, chat, approval, approve }) =>
        reached(
          Effect.gen(function* () {
            const kept = yield* find(computer, chat);
            const held = kept.held.get(approval);
            if (held === undefined)
              return yield* Effect.fail(
                refused('That approval was already answered'),
              );
            kept.held.delete(approval);
            yield* add(kept, {
              _tag: 'ApprovalAnswered',
              approval,
              approved: approve,
              at: yield* now,
            });
            yield* turnOf(
              kept,
              Effect.gen(function* () {
                const turn = (made += 1);
                if (!approve) {
                  yield* say(
                    kept,
                    `reply-${turn}`,
                    'Okay, I’ll leave it as it is.',
                  );
                  return yield* ended(kept, 'completed');
                }
                const outcome = yield* tool(
                  kept,
                  `call-${turn}-run`,
                  held.action,
                  run(kept.info.target, held.action, held.input),
                );
                yield* say(
                  kept,
                  `reply-${turn}`,
                  outcome._tag === 'Success'
                    ? resultText(outcome.success)
                    : `That didn’t work: ${valueText(outcome.failure instanceof Error ? outcome.failure.message : outcome.failure)}`,
                );
                yield* ended(kept, 'completed');
              }),
            );
          }),
        ),
      cancel: ({ computer, chat }) =>
        Effect.gen(function* () {
          const kept = yield* find(computer, chat);
          if (kept.turn === null) return;
          yield* Fiber.interrupt(kept.turn);
          yield* add(kept, {
            _tag: 'Ended',
            outcome: 'cancelled',
            at: yield* now,
          });
          yield* status(kept, 'done');
        }),
      notes: (computer) =>
        Effect.succeed({
          skill: [
            `# ${definition.title}`,
            '',
            definition.about,
            '',
            '## What it can do',
            '',
            ...definition.actions
              .filter((action: AnyAction) => action._tag === 'Action')
              .map(
                (action: AnyAction) =>
                  `- \`${action.name}\`${action.about === undefined ? '' : `: ${action.about}`}`,
              ),
          ].join('\n'),
          learnings: [
            '## Prefers short titles',
            '- Learned: keeps titles under five words.',
            '- Why it matters: long titles get cut off on the phone.',
            `- From: 2026-12-01 · chat chat-1 on ${computer}`,
          ].join('\n'),
        }),
    };
    return agent;
  });
