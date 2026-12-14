import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { ModelChoice, Provider } from '@kestack/connect-plugin-contract/shared';
import { Agents } from '../../../../../services/agents/contract/index.js';
import { Store } from '../../../../../services/store/contract/index.js';

const Settings = {
  on: Schema.Array(Provider),
  models: Schema.Array(ModelChoice),
};

export const AgentsShape = Actor.define('Agents', {
  description:
    'Which agents this Computer lets its Plugins use and the Models offered to them, kept in ke-connect.db and changed only here',
  requires: [Store, Agents],
  model: {
    ...Settings,
    stored: Schema.Struct(Settings),
  },
  state: {
    Recovering: {},
    Ready: {},
  },
  message: {
    Recovered: Settings,
    AgentTurned: { provider: Provider, on: Schema.Boolean },
    ModelsSet: { models: Schema.Array(ModelChoice) },
    Kept: Settings,
  },
  emits: {
    OffChanged: { off: Schema.Array(Provider) },
  },
});
