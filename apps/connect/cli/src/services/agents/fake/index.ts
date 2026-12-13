import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import {
  ModelChoice,
  Provider,
  type ProviderState,
} from '@kestack/connect-protocol/agent';
import type { AgentService } from '@kestack/ai-toolkit/agent';
import { AgentsRefused } from '@kestack/connect-protocol/agent';
import { Agents } from '../contract/index.js';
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
    Layer.sync(Agents, () => {
      const made = new Map<Provider, AgentService>();
      const agentOf = (provider: Provider) => {
        const found = made.get(provider) ?? makeScriptedAgent(provider);
        made.set(provider, found);
        return found;
      };
      return Agents.of({
        providers: Effect.map(SubscriptionRef.get(state), (now) =>
          PROVIDERS.map((provider): ProviderState => ({
            provider,
            on: now.on.includes(provider),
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
        setAgent: (provider, on) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            on: on
              ? [...now.on.filter((each) => each !== provider), provider]
              : now.on.filter((each) => each !== provider),
          })),
        models: Effect.map(SubscriptionRef.get(state), (now) =>
          now.models.filter((model) => now.on.includes(model.provider)),
        ),
        setModels: (models) =>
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
          }),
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
      });
    }),
});

export type AgentsState = typeof AgentsState.Type;
