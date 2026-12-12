import { Actor } from '@kestack/kabuki';
import { Plugins } from './children/actor-plugins/index.js';
import { Tunnel } from './children/actor-tunnel/index.js';
import {
  CliShape,
  init,
  signedInUpdates,
  signedInWorkers,
  signingInUpdates,
  signingInWorkers,
  updates,
  workers,
} from './logic/index.js';

export const Cli = CliShape.build({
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
          props: ({ model, state }) => ({
            routes: model.routes,
            plugins: model.plugins,
            computerId: state.who.connection.id,
          }),
          emits: {
            TunnelAddressChanged: ({ url, key }) => ({
              _tag: 'TunnelAddressChanged',
              url,
              key,
            }),
            TunnelFailed: ({ reason }) => ({ _tag: 'TunnelFailed', reason }),
            RestartAsked: ({ plugin }) => ({ _tag: 'RestartAsked', plugin }),
            ReportAsked: () => ({ _tag: 'ReportRequested' }),
          },
        }),
        plugins: Actor.child(Plugins, {
          input: ({ model, state }) => ({
            home: model.settings.home,
            computer: model.connection.name,
            version: model.connection.version,
            computerId: state.who.connection.id,
            computerSocket: model.settings.computerSocket,
            releasesEvery: model.settings.releasesEvery,
          }),
          props: ({ model }) => ({
            runs: model.runs,
            restartsAsked: model.restartsAsked,
          }),
          emits: {
            Changed: ({ plugins, routes }) => ({
              _tag: 'PluginsChanged',
              plugins,
              routes,
            }),
            ReportRequested: () => ({ _tag: 'ReportRequested' }),
          },
        }),
      },
    },
  },
});
