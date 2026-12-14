import { Effect } from 'effect';
import { AgentsApi, AgentsRefused } from '../contract/index.js';
import { Agents } from '../../../../services/agents/contract/index.js';
import { Secrets } from '../../../../services/secrets/contract/index.js';

const refused = (failed: { readonly message: string }) =>
  new AgentsRefused({ why: failed.message });

export const agentsHandlers = AgentsApi.toLayer(
  Effect.gen(function* () {
    const agents = yield* Agents;
    const secrets = yield* Secrets;
    return {
      Providers: () => agents.providers,
      SetAgent: ({ provider, on }) => agents.setAgent(provider, on),
      Models: () => agents.models,
      SetModels: ({ models }) => agents.setModels(models),
      Keys: () => Effect.mapError(secrets.list, refused),
      SetKey: ({ name, value }) =>
        Effect.mapError(secrets.set(name, value), refused),
      RemoveKey: ({ name }) => Effect.mapError(secrets.remove(name), refused),
    };
  }),
);
