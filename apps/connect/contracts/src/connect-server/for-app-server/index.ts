import { ConnectServerForAppServer } from './contract.ts';
import { Deprecated } from './deprecated.ts';
import revisions from './revisions.json' with { type: 'json' };

export {
  ConnectServerForAppServer,
  PATH,
  Refused,
  TOOLS_PATH,
} from './contract.ts';
export const ConnectServerForAppServerAnswers =
  ConnectServerForAppServer.merge(Deprecated);
export const REVISION = revisions[0]!.revision;
export const PROVIDED = { revision: REVISION, minRevision: 1 };

export type { Setup } from './contract.ts';
