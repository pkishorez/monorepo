import { CloudUiForConnectUi } from './contract.ts';
import { Deprecated } from './deprecated.ts';
import revisions from './revisions.json' with { type: 'json' };

export { Accounts } from './accounts.ts';
export { CloudUiForConnectUi, DEVICE, HANDSHAKE } from './contract.ts';
export { ReduceMotion } from './preferences.ts';
export { Refused } from './refused.ts';
export const CloudUiForConnectUiAnswers = CloudUiForConnectUi.merge(Deprecated);
export const REVISION = revisions[0]!.revision;
export const PROVIDED = { revision: REVISION, minRevision: 1 };

export type { Account } from './accounts.ts';
export type { ConnectUi } from './contract.ts';
