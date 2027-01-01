import { CloudServerForConnectUi } from './contract.ts';
import { Deprecated } from './deprecated.ts';
import revisions from './revisions.json' with { type: 'json' };

export { Apps, AppsCalls } from './apps.ts';
export { CallsForConnectUi } from './calls.ts';
export { Computer, ComputersCalls } from './computers.ts';
export { CloudServerForConnectUi, PATH } from './contract.ts';
export {
  Favourite,
  Favourites,
  FavouritesCalls,
  isSameFavourite,
  withFavourite,
  withFavouriteAt,
  withoutFavourite,
} from './favourites.ts';
export { LocalAppsCalls } from './local-apps.ts';
export { Refused } from './refused.ts';
export { Release, ReleaseCalls } from './release.ts';
export const CloudServerForConnectUiAnswers =
  CloudServerForConnectUi.merge(Deprecated);
export const REVISION = revisions[0]!.revision;
export const PROVIDED = { revision: REVISION, minRevision: 1 };

export type { AppAbout } from './local-apps.ts';
export type { App, AppInfo } from './apps.ts';
export type { AppOnComputer, LocalInfo, Status } from './computers.ts';

export type { WhichFavourite } from './favourites.ts';
