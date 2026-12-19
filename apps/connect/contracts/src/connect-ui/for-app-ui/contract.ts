import { RpcGroup } from 'effect/rpc';
import { AboutCall } from '../../../about/index.ts';

export const HELLO = 'connect-ui/for-app-ui';

export const ConnectUiForAppUi = RpcGroup.make(AboutCall);
