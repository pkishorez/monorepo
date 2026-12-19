import { RpcGroup } from 'effect/rpc';
import { AboutCall } from '../../../about/index.ts';

export const PATH = '/rpc/for-launcher';

export const CloudForLauncher = RpcGroup.make(AboutCall);
