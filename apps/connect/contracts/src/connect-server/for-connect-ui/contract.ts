import { RpcGroup } from 'effect/rpc';
import { AboutCall } from '../../../about/index.ts';

export const PATH = '/rpc/for-connect-ui';

export const ConnectServerForConnectUi = RpcGroup.make(AboutCall);
