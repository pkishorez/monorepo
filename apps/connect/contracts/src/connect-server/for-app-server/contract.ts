import { RpcGroup } from 'effect/rpc';
import { AboutCall } from '../../../about/index.ts';

export const PATH = '/rpc/for-app-server';

export const ConnectServerForAppServer = RpcGroup.make(AboutCall);
