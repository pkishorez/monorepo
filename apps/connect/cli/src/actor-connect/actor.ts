import { Actor } from '@kestack/kabuki';
import { Instance } from './children/actor-instance/index.js';
import { Tunnel } from './children/actor-tunnel/index.js';
import {
  ConnectShape,
  init,
  instanceInputOf,
  instanceKeys,
  routesOf,
  saidOf,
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
            routes: routesOf(model),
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
        instances: Actor.child(Instance, {
          each: ({ model }) => instanceKeys(model),
          input: ({ model, state }, key) =>
            instanceInputOf(model, key, state.who.connection.id),
          props: ({ model }, key) => ({
            hostPort: model.hostPort,
            said: saidOf(model, key),
          }),
          emits: {
            Prepared: ({ port, token }, key) => ({
              _tag: 'InstancePrepared',
              key,
              port,
              token,
            }),
            StatusChanged: ({ status }, key) => ({
              _tag: 'StatusChanged',
              key,
              status,
            }),
          },
        }),
      },
    },
  },
});
