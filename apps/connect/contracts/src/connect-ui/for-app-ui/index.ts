import { ConnectUiForAppUi } from './contract.ts';
import { Deprecated } from './deprecated.ts';
import revisions from './revisions.json' with { type: 'json' };

export {
  AppRelease,
  AppUpdate,
  COMPUTER_GROUP,
  ConnectUiForAppUi,
  HANDSHAKE,
  KeptFile,
  Refused,
} from './contract.ts';
export const ConnectUiForAppUiAnswers = ConnectUiForAppUi.merge(Deprecated);
export const REVISION = revisions[0]!.revision;
export const PROVIDED = { revision: REVISION, minRevision: 1 };

export type {
  AppComputer,
  AppServer,
  FileName,
  Pattern,
  SafeArea,
} from './contract.ts';
