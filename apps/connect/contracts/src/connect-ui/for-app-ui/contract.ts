import { RpcGroup } from 'effect/rpc';
import { ReplicaRpc } from '@kestack/replica-toolkit/rpc';
import { AboutCall } from '../../../about/index.ts';
import { ComputersCalls } from './computers.ts';
import { FilesCalls } from './files.ts';
import { HapticsCalls } from './haptics.ts';
import { ReleaseCalls } from './release.ts';
import { ScreenCalls } from './screen.ts';
import { ThingsCalls } from './things.ts';

export const HANDSHAKE = 'connect/for-app-ui';

export const COMPUTER_GROUP = 'computerId';

export const ConnectUiForAppUi = RpcGroup.make(AboutCall).merge(
  ComputersCalls,
  ScreenCalls,
  FilesCalls,
  ReleaseCalls,
  HapticsCalls,
  ThingsCalls,
  ReplicaRpc.group,
);
