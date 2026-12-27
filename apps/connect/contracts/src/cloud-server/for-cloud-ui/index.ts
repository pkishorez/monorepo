import { CloudServerForCloudUi } from './contract.ts';
import { Deprecated } from './deprecated.ts';
import revisions from './revisions.json' with { type: 'json' };

export { CloudServerForCloudUi, PATH, Refused, Release } from './contract.ts';
export const CloudServerForCloudUiAnswers =
  CloudServerForCloudUi.merge(Deprecated);
export const REVISION = revisions[0]!.revision;
export const PROVIDED = { revision: REVISION, minRevision: 1 };
