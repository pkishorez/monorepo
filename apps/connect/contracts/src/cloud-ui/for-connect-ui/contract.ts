import { RpcGroup } from 'effect/rpc';
import { AboutCall } from '../../../about/index.ts';
import { AccountsCalls } from './accounts.ts';
import { CloudCalls } from './cloud.ts';
import { ReleaseCalls } from './release.ts';
import { ScreenCalls } from './screen.ts';

export const HANDSHAKE = 'showConnectUi';

export const DEVICE = {
  storage: 'connect',
  group: 'account',
  filesOfApps: 'wanted-files',
} as const;

export const CloudUiForConnectUi = RpcGroup.make(AboutCall).merge(
  ReleaseCalls,
  CloudCalls,
  AccountsCalls,
  ScreenCalls,
);

export interface ConnectUi {
  readonly [HANDSHAKE]: (
    into: HTMLElement,
    port: MessagePort,
    onBroken: (error: unknown) => void,
  ) => () => void;
}
