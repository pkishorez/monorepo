import { Rpc, RpcGroup } from 'effect/rpc';
import { AboutCall } from '../../../about/index.ts';

export const PATH = '/rpc/for-connect-server';

export const LauncherForConnectServer = RpcGroup.make(
  AboutCall,
  Rpc.make('ReportReady'),
  Rpc.make('CheckForUpdate'),
);
