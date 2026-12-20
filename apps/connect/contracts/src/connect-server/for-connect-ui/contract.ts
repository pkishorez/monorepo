import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { AboutCall } from '../../../about/index.ts';

export const PATH = '/rpc/for-connect-ui';

export const ConnectServerForConnectUi = RpcGroup.make(
  AboutCall,
  Rpc.make('Hello', { success: Schema.String }),
);
