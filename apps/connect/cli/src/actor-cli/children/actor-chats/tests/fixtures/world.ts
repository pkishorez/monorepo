import {
  Deferred,
  Effect,
  Layer,
  Queue,
  Schema,
  type Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import type { RunInput } from '@kestack/ai-toolkit/agent';
import {
  type ChatEvent,
  type ModelChoice,
  Provider,
} from '@kestack/connect-plugin-contract/shared';
import { Actor, Runtime } from '@kestack/kabuki';
import { Agents } from '../../../../../services/agents/contract/index.js';
import { agents } from '../../../../../services/agents/fake/index.js';
import { layer as chatsLayer } from '../../../../../services/chats/real/index.js';
import { layer as doorLayer } from '../../../../../services/door/real/index.js';
import {
  target,
  type TargetState,
} from '../../../../../services/target/fake/index.js';
import { store } from '../../../../../services/store/fake/index.js';
import { Agents as AgentsActor } from '../../../actor-agents/index.js';
import { Chats } from '../../index.js';

export const PLUGIN = 'todos';
export const COMPUTER = 'computer-1';
export const TARGET = 'computer-2';
export const CREDENTIAL = 'signed-by-cloud';

const Host = Actor.define('Host', {
  model: { computerId: Schema.String, off: Schema.Array(Provider) },
  message: { OffChanged: { off: Schema.Array(Provider) } },
}).build({
  init: () => ({ model: { computerId: COMPUTER, off: [] } }),
  on: { OffChanged: ({ off }) => ({ model: { off: [...off] } }) },
  children: {
    agents: Actor.child(AgentsActor, {
      emits: { OffChanged: ({ off }) => ({ _tag: 'OffChanged', off }) },
    }),
    chats: Actor.child(Chats, {
      input: ({ model }) => ({ computerId: model.computerId }),
      props: ({ model }) => ({ locals: {}, off: model.off }),
    }),
  },
});

export const CLAUDE: ModelChoice = {
  provider: 'claude',
  model: 'claude-small',
};

export interface Agent {
  readonly prompts: Array<string>;
  readonly inputs: Array<RunInput>;
  readonly held: { gate: Deferred.Deferred<void> | null };
  readonly dies: { now: boolean };
}

const toldAgents = (agent: Agent) =>
  Layer.effect(
    Agents,
    Effect.map(Effect.service(Agents), (inner) =>
      Agents.of({
        ...inner,
        agent: (provider) =>
          Effect.map(inner.agent(provider), (harness) => {
            const waited = <A, E>(stream: Stream.Stream<A, E>) => {
              const gate = agent.held.gate;
              return gate === null
                ? stream
                : Stream.unwrap(Effect.as(Deferred.await(gate), stream));
            };
            return {
              ...harness,
              run: (input) => {
                if (agent.dies.now) throw new Error('the harness broke');
                agent.prompts.push(input.prompt);
                agent.inputs.push(input);
                return waited(harness.run(input));
              },
              send: (input) => {
                agent.prompts.push(input.prompt);
                agent.inputs.push(input);
                return waited(harness.send(input));
              },
            };
          }),
      }),
    ),
  ).pipe(
    Layer.provide(
      Layer.unwrap(
        Effect.map(SubscriptionRef.make(agents.initial), agents.layer),
      ),
    ),
  );

export const makeAgent = (): Agent => ({
  prompts: [],
  inputs: [],
  held: { gate: null },
  dies: { now: false },
});

export const layerOf = (
  plugins: string,
  calls: SubscriptionRef.SubscriptionRef<TargetState>,
  agent: Agent,
  on: ReadonlyArray<Provider> = ['claude', 'codex'],
  chats: ReturnType<typeof chatsLayer> = chatsLayer({ plugins }),
) =>
  Layer.mergeAll(
    chats,
    doorLayer,
    target.layer(calls),
    toldAgents(agent),
    Layer.unwrap(
      Effect.map(
        SubscriptionRef.make<typeof store.initial>({
          ...store.initial,
          agentsOn: [...on],
        }),
        store.layer,
      ),
    ),
  );

export const open = (layer: ReturnType<typeof layerOf>) =>
  Effect.gen(function* () {
    const runtime = yield* Runtime.scoped(Host, { layer });
    const chats = () => runtime.root.children.chats;
    yield* chats().until((now) => now._tag === 'Ready');
    yield* runtime.root.children.agents.until((now) => now._tag === 'Ready');
    const chat = (id: string) =>
      Effect.gen(function* () {
        yield* chats().operations.wake({ plugin: PLUGIN, chat: id });
        const found = chats().child('chats', `${PLUGIN}/${id}`);
        if (found === undefined) return yield* Effect.die(`no Chat ${id}`);
        return found;
      });
    const start = (text: string, model: ModelChoice = CLAUDE) =>
      Effect.gen(function* () {
        const { chat: id } = yield* chats().operations.start({
          plugin: PLUGIN,
          target: TARGET,
          model,
          skill: null,
        });
        const found = yield* chat(id);
        const acked = yield* found.operations.prompt({
          text,
          credential: CREDENTIAL,
        });
        return { id, chat: found, acked };
      });
    const settled = (id: string) =>
      Effect.flatMap(chat(id), (found) =>
        found.until(
          (now) =>
            (now._tag === 'Idle' ||
              now._tag === 'Waiting' ||
              now._tag === 'Failed') &&
            now.model.unkept.length === 0,
        ),
      );
    return { runtime, chats, chat, start, settled };
  });

export const collect = <E>(
  events: Effect.Effect<Queue.Dequeue<ChatEvent, E>, never, Scope.Scope>,
) =>
  Effect.map(
    Stream.runCollect(Stream.unwrap(Effect.map(events, Stream.fromQueue))),
    (all) => Array.from(all),
  );

export const textsOf = (events: ReadonlyArray<ChatEvent>) =>
  events.flatMap((event) => (event._tag === 'Text' ? [event.text] : []));
