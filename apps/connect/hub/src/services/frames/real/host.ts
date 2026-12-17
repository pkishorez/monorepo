import { Layer, type Stream } from 'effect';
import { HostRpc, type Insets } from '@kestack/connect-host-contract';
import { type Port, server } from '@kestack/rpc-toolkit/rpc/message-port';
import type { Agents } from '../../agents/contract/index.ts';
import type { Cloud } from '../../cloud/contract/index.ts';
import type { Phone } from '../../phone/contract/index.ts';
import type { FrameAt } from '../contract/index.ts';
import type { Board } from './board.ts';
import { callsHandlers } from './calls.ts';
import { chatHandlers } from './chat.ts';
import { computersHandlers } from './computers.ts';
import { filesHandlers } from './files.ts';
import { lifecycleHandlers } from './lifecycle.ts';
import { phoneHandlers } from './phone.ts';
import type { ThemeShown } from './theme.ts';

export interface Around {
  readonly space: Stream.Stream<{
    readonly insets: Insets;
    readonly screen: Insets;
    readonly keyboard: number;
  }>;
  readonly theme: Stream.Stream<ThemeShown>;
}

export interface Hosting {
  readonly at: FrameAt;
  readonly local: boolean;
  readonly cloud: Cloud['Service'];
  readonly phone: Phone['Service'];
  readonly agents: Agents['Service'];
  readonly board: Board;
  readonly around: Around;
  readonly signedIn: Stream.Stream<ReadonlyArray<string>>;
}

export const hostHandlers = (hosting: Hosting) =>
  Layer.mergeAll(
    computersHandlers(hosting),
    callsHandlers(hosting),
    filesHandlers(hosting),
    phoneHandlers(hosting),
    chatHandlers(hosting),
    lifecycleHandlers(hosting),
  );

export const serveHost = (port: Port, hosting: Hosting) =>
  server(HostRpc, port).pipe(Layer.provide(hostHandlers(hosting)));
