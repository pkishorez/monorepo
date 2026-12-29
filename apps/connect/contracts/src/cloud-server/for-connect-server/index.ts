import { CloudServerForConnectServer } from './contract.ts';
import { Deprecated } from './deprecated.ts';
import revisions from './revisions.json' with { type: 'json' };

export {
  AppId,
  CloudServerForConnectServer,
  ComputerSeen,
  PATH,
  Refused,
  WantedApp,
} from './contract.ts';
export const CloudServerForConnectServerAnswers =
  CloudServerForConnectServer.merge(Deprecated);
export const REVISION = revisions[0]!.revision;
export const PROVIDED = { revision: REVISION, minRevision: 1 };

export type { CheckIn, CheckInAnswer, File, Status } from './contract.ts';
