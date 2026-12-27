import { CloudServerForConnectUi } from './contract.ts';
import { Deprecated } from './deprecated.ts';
import revisions from './revisions.json' with { type: 'json' };

export {
  Apps,
  CloudServerForConnectUi,
  Computer,
  PATH,
  Refused,
  Release,
} from './contract.ts';
export const CloudServerForConnectUiAnswers =
  CloudServerForConnectUi.merge(Deprecated);
export const REVISION = revisions[0]!.revision;
export const PROVIDED = { revision: REVISION, minRevision: 1 };

export type { App, AppInfo, AppOnComputer, Status } from './contract.ts';
