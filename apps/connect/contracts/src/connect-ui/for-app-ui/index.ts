import { ConnectUiForAppUi } from './contract.ts';
import { Deprecated } from './deprecated.ts';
import revisions from './revisions.json' with { type: 'json' };

export { COMPUTER_GROUP, ConnectUiForAppUi, HANDSHAKE } from './contract.ts';
export { KeptFile } from './files.ts';
export { Refused } from './refused.ts';
export { AppRelease, AppUpdate, LocalBuild } from './release.ts';
export { Thing } from './things.ts';
export const ConnectUiForAppUiAnswers = ConnectUiForAppUi.merge(Deprecated);
export const REVISION = revisions[0]!.revision;
export const PROVIDED = { revision: REVISION, minRevision: 1 };

export type { AppComputer, AppServer } from './computers.ts';
export type { FileName } from './files.ts';
export type { Pattern } from './haptics.ts';
export type { SafeArea } from './screen.ts';
