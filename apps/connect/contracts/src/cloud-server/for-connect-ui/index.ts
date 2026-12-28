import { CloudServerForConnectUi } from './contract.ts';
import { Deprecated } from './deprecated.ts';
import revisions from './revisions.json' with { type: 'json' };

export { Apps, AppsCalls } from './apps.ts';
export { Computer, ComputersCalls } from './computers.ts';
export { CloudServerForConnectUi, PATH } from './contract.ts';
export { Refused } from './refused.ts';
export { Release, ReleaseCalls } from './release.ts';
export const CloudServerForConnectUiAnswers =
  CloudServerForConnectUi.merge(Deprecated);
export const REVISION = revisions[0]!.revision;
export const PROVIDED = { revision: REVISION, minRevision: 1 };

export type { App, AppInfo } from './apps.ts';
export type { AppOnComputer, Status } from './computers.ts';
