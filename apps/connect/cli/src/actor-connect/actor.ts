import { Actor } from '@kestack/kabuki';
import { Plugins } from './children/actor-plugins/index.js';
import { Tunnel } from './children/actor-tunnel/index.js';
import {
  ConnectShape,
  init,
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
          props: ({ model, state }) => ({
            routes: model.routes,
            computer: model.settings.computerSocket,
            computerId: state.who.connection.id,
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
        plugins: Actor.child(Plugins, {
          input: ({ model, state }) => ({
            home: model.settings.home,
            computer: model.connection.name,
            version: model.connection.version,
            computerId: state.who.connection.id,
            computerSocket: model.settings.computerSocket,
          }),
          props: ({ model }) => ({
            official: model.official,
            computers: model.computers,
            address: model.address,
            answeredAt: model.answeredAt,
            checkedAt: model.checkedAt,
          }),
          emits: {
            Changed: ({ statuses, reported, routes }) => ({
              _tag: 'PluginsChanged',
              statuses,
              reported,
              routes,
            }),
            ReportRequested: () => ({ _tag: 'ReportRequested' }),
          },
        }),
      },
    },
  },
});
