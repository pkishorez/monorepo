import { Effect, Layer, Option, Ref, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import {
  ModelChoice,
  Provider,
  type ProviderState,
} from '@kestack/connect-plugin-contract/shared';
import type { AgentService } from '@kestack/ai-toolkit/agent';
import { AgentsRefused } from '@kestack/connect-cloud-contract/agent';
import {
  Agents,
  type AgentsSettings,
  type SettingsAnswers,
} from '../contract/index.js';
import { makeScriptedAgent } from './agent.js';

export { makeScriptedAgent } from './agent.js';

const PROVIDERS = Provider.literals;

export const AgentsState = Schema.Struct({
  on: Schema.Array(Provider),
  missing: Schema.Array(Provider),
  models: Schema.Array(ModelChoice),
});

const OF_PROVIDER = Schema.Struct({ provider: Provider });

export const agents = Fake.make({
  name: 'agents',
  state: AgentsState,
  initial: {
    on: ['claude'],
    missing: ['antigravity'],
    models: [{ provider: 'claude', model: 'claude-small' }],
  },
  controls: {
    ProviderInstalled: Fake.control(
      AgentsState,
      OF_PROVIDER,
      ({ provider }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          missing: now.missing.filter((each) => each !== provider),
        })),
    ),
    ProviderRemoved: Fake.control(
      AgentsState,
      OF_PROVIDER,
      ({ provider }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          missing: [
            ...now.missing.filter((each) => each !== provider),
            provider,
          ],
        })),
    ),
  },
  layer: (state) =>
    Layer.effect(
      Agents,
      Effect.gen(function* () {
        const answering = yield* Ref.make(Option.none<SettingsAnswers>());
        const made = new Map<Provider, AgentService>();
        const agentOf = (provider: Provider) => {
          const found = made.get(provider) ?? makeScriptedAgent(provider);
          made.set(provider, found);
          return found;
        };
        const ownSettings = Effect.map(
          SubscriptionRef.get(state),
          (now): AgentsSettings => ({ on: now.on, models: now.models }),
        );
        const settings = Effect.flatMap(
          Ref.get(answering),
          Option.match({
            onNone: () => ownSettings,
            onSome: (given) => given.settings,
          }),
        );
        const ownSetModels = (models: ReadonlyArray<ModelChoice>) =>
          Effect.flatMap(SubscriptionRef.get(state), (now) => {
            const off = models.find(
              (model) => !now.on.includes(model.provider),
            );
            return off === undefined
              ? SubscriptionRef.update(state, (was) => ({
                  ...was,
                  models: [...models],
                }))
              : Effect.fail(
                  new AgentsRefused({
                    why: `Turn ${off.provider} on before adding ${off.model}`,
                  }),
                );
          });
        const ownSetAgent = (provider: Provider, on: boolean) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            on: on
              ? [...now.on.filter((each) => each !== provider), provider]
              : now.on.filter((each) => each !== provider),
          }));
        return Agents.of({
          providers: Effect.flatMap(settings, ({ on }) =>
            Effect.map(SubscriptionRef.get(state), (now) =>
              PROVIDERS.map((provider): ProviderState => ({
                provider,
                on: on.includes(provider),
                found: now.missing.includes(provider)
                  ? { _tag: 'Missing' }
                  : {
                      _tag: 'Installed',
                      version: '1.0.0',
                      signedIn: true,
                      account: 'ada@fake',
                      models: [
                        {
                          id: `${provider}-small`,
                          name: 'Small',
                          efforts: [],
                          default: true,
                        },
                      ],
                    },
              })),
            ),
          ),
          setAgent: (provider, on) =>
            Effect.flatMap(
              Ref.get(answering),
              Option.match({
                onNone: () => ownSetAgent(provider, on),
                onSome: (given) => given.setAgent(provider, on),
              }),
            ),
          models: Effect.map(settings, ({ on, models }) =>
            models.filter((model) => on.includes(model.provider)),
          ),
          setModels: (models) =>
            Effect.flatMap(
              Ref.get(answering),
              Option.match({
                onNone: () => ownSetModels(models),
                onSome: (given) => given.setModels(models),
              }),
            ),
          agent: (provider) =>
            Effect.flatMap(SubscriptionRef.get(state), (now) =>
              now.missing.includes(provider)
                ? Effect.fail(
                    new AgentsRefused({
                      why: `${provider} is not installed on this Computer`,
                    }),
                  )
                : Effect.succeed(agentOf(provider)),
            ),
          answer: (given) =>
            Effect.acquireRelease(Ref.set(answering, Option.some(given)), () =>
              Ref.set(answering, Option.none()),
            ),
        });
      }),
    ),
});

export type AgentsState = typeof AgentsState.Type;
