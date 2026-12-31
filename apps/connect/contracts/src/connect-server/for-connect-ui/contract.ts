import { AgentsCalls } from './agents.ts';
import { AppDataCalls } from './app-data.ts';
import { AppsCalls } from './apps.ts';
import { CardsCalls } from './cards.ts';
import { ChatsCalls } from './chats.ts';
import { CloudCalls } from './cloud.ts';
import { FoldersCalls } from './folders.ts';
import { LocalAppsCalls } from './local-apps.ts';
import { MemoriesCalls } from './memories.ts';
import { SchedulesCalls } from './schedules.ts';

export const PATH = '/rpc/for-connect-ui';

export const UI_PREFIX = '/local-apps';

export const uiPath = (appId: string, uiSha256: string) =>
  `${UI_PREFIX}/${appId}/${uiSha256}.mjs`;

export const ConnectServerForConnectUi = AppsCalls.merge(
  LocalAppsCalls,
  AppDataCalls,
  FoldersCalls,
  CloudCalls,
  AgentsCalls,
  ChatsCalls,
  CardsCalls,
  SchedulesCalls,
  MemoriesCalls,
);
