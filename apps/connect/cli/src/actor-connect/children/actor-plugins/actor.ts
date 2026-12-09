import { Actor } from '@kestack/kabuki';
import { Plugin } from './children/actor-plugin/index.js';
import {
  init,
  pluginInputOf,
  pluginKeys,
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
    plugins: Actor.child(Plugin, {
      each: ({ model }) => pluginKeys(model),
      input: ({ model }, key) => pluginInputOf(model, key),
      props: ({ model }, key) => ({
        hostPort: model.hostPort,
        said: saidOf(model, key),
      }),
      emits: {
        Prepared: ({ port, token, uses }, key) => ({
          _tag: 'PluginPrepared',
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
