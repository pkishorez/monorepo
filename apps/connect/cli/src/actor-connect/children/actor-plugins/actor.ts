import { Actor } from '@kestack/kabuki';
import { Instance } from './children/actor-instance/index.js';
import {
  init,
  instanceInputOf,
  instanceKeys,
  PluginsShape,
  saidOf,
  updates,
  workers,
} from './logic/index.js';

export const Plugins = PluginsShape.build({
  init,
  on: updates,
  workers,
  children: {
    instances: Actor.child(Instance, {
      each: ({ model }) => instanceKeys(model),
      input: ({ model }, key) => instanceInputOf(model, key),
      props: ({ model }, key) => ({
        hostPort: model.hostPort,
        said: saidOf(model, key),
      }),
      emits: {
        Prepared: ({ port, token, uses }, key) => ({
          _tag: 'InstancePrepared',
          key,
          port,
          token,
          uses,
        }),
        StatusChanged: ({ status }, key) => ({
          _tag: 'StatusChanged',
          key,
          status,
        }),
      },
    }),
  },
});
