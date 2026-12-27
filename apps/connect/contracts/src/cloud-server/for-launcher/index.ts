import { CloudServerForLauncher } from './contract.ts';
import { Deprecated } from './deprecated.ts';
import revisions from './revisions.json' with { type: 'json' };

export { CloudServerForLauncher, PATH, Refused } from './contract.ts';
export const CloudServerForLauncherAnswers =
  CloudServerForLauncher.merge(Deprecated);
export const REVISION = revisions[0]!.revision;
export const PROVIDED = { revision: REVISION, minRevision: 1 };

export type { CheckIn, CheckInAnswer } from './contract.ts';
