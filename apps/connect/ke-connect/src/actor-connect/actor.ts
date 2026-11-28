import { Actor } from '@kestack/kabuki';
import { Plugin } from './children/actor-plugin/index.js';
import { Tunnel } from './children/actor-tunnel/index.js';
import {
  ConnectShape,
  computerOf,
  directoryOf,
  init,
  pluginInputOf,
  pluginKeys,
  routesOf,
  signedInUpdates,
  signedInWorkers,
  signingInUpdates,
  signingInWorkers,
  updates,
  workers,
} from './logic/index.js';

export const Connect = ConnectShape.build({
  init,
  on: updates,
  workers,
  states: {
    SigningIn: { on: signingInUpdates, workers: signingInWorkers },
    SignedIn: {
      on: signedInUpdates,
      workers: signedInWorkers,
      children: {
        tunnel: Actor.child(Tunnel, {
          input: ({ model }) => model.settings.tunnel,
          props: ({ model }) => ({
            routes: routesOf(model),
            computer: computerOf(model),
          }),
          emits: {
            TunnelAddressChanged: ({ url, key }) => ({
              _tag: 'TunnelAddressChanged',
              url,
              key,
            }),
            TunnelFailed: ({ reason }) => ({ _tag: 'TunnelFailed', reason }),
          },
        }),
        plugins: Actor.child(Plugin, {
          each: ({ model }) => pluginKeys(model),
          input: ({ model }, key) => pluginInputOf(model, key),
          props: ({ model, state }) => ({
            computer: state.who.connection,
            directory: directoryOf(model, state.who.connection.id),
          }),
          emits: {
            StatusChanged: ({ name, status }) => ({
              _tag: 'PluginStatusChanged',
              name,
              status,
            }),
          },
        }),
      },
    },
  },
});
