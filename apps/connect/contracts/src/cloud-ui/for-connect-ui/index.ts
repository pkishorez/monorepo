import { CloudUiForConnectUi } from './contract.ts';
import { Deprecated } from './deprecated.ts';
import revisions from './revisions.json' with { type: 'json' };

export {
  AccountAsk,
  Accounts,
  CloudUiForConnectUi,
  DEVICE,
  HANDSHAKE,
  Refused,
} from './contract.ts';
export const CloudUiForConnectUiAnswers = CloudUiForConnectUi.merge(Deprecated);
export const REVISION = revisions[0]!.revision;
export const PROVIDED = { revision: REVISION, minRevision: 1 };

export type { Account, ConnectUi } from './contract.ts';
