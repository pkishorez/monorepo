import { Layer } from 'effect';
import {
  ConnectServerForConnectUi,
  PATH,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { server as serve } from '@kestack/rpc-toolkit/rpc/websocket/long-running';
import { agentsHandlers } from './agents.ts';
import { appDataHandlers } from './app-data.ts';
import { appsHandlers } from './apps.ts';
import { cardsHandlers } from './cards.ts';
import { chatsHandlers } from './chats.ts';
import { cloudHandlers } from './cloud.ts';
import { foldersHandlers } from './folders.ts';
import { localAppsHandlers } from './local-apps.ts';
import { memoriesHandlers } from './memories.ts';
import { schedulesHandlers } from './schedules.ts';
import type { RunningServer } from './shared.ts';

export const handlersForConnectUi = ({
  key,
  server,
}: {
  readonly key: string;
  readonly server: RunningServer;
}) =>
  serve(
    ConnectServerForConnectUi,
    Layer.mergeAll(
      agentsHandlers(server),
      chatsHandlers(server),
      cardsHandlers(server),
      appsHandlers(server),
      localAppsHandlers(server),
      foldersHandlers,
      appDataHandlers(server),
      cloudHandlers(server),
      memoriesHandlers(server),
      schedulesHandlers(server),
    ),
    { path: PATH, key },
  );
