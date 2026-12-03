import { Layer } from 'effect';
import { RpcGroup } from 'effect/rpc';
import { client } from '@kestack/rpc-toolkit/rpc/websocket';
import { ComputerApi } from '@kestack/connect/computer';
import {
  COMPUTER_PATH,
  keyProtocols,
  pluginPath,
} from '@kestack/connect-plugin/link';
import { Reach, type Target } from '../contract/index.ts';

const AnyPluginApi = RpcGroup.make();

const socketAt = (target: Target, path: string) =>
  `${target.url.replace(/^http/, 'ws').replace(/\/+$/, '')}${path}`;

export const reachLayer = Layer.succeed(
  Reach,
  Reach.of({
    computer: (target) =>
      client(ComputerApi, {
        url: socketAt(target, COMPUTER_PATH),
        protocols: keyProtocols(target.key),
      }),
    plugin: (target, { plugin, name, hash }) =>
      client(AnyPluginApi, {
        url: socketAt(target, pluginPath(plugin, name, hash)),
        protocols: keyProtocols(target.key),
      }),
  }),
);
