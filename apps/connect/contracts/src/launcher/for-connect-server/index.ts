import { LauncherForConnectServer } from './contract.ts';
import { Deprecated } from './deprecated.ts';
import revisions from './revisions.json' with { type: 'json' };

export {
  LauncherForConnectServer,
  PATH,
  Refused,
  ToolsAddress,
} from './contract.ts';
export const LauncherForConnectServerAnswers =
  LauncherForConnectServer.merge(Deprecated);
export const REVISION = revisions[0]!.revision;
export const PROVIDED = { revision: REVISION, minRevision: 1 };

export type { Setup, ToolsAddress as ToolsAddressSeen } from './contract.ts';
