import { FakeAppsRpc } from './fake-apps.js';
import { ShotsRpc } from './shots.js';

export const RPC_PATH = '/rpc';

export const DevtoolsRpc = FakeAppsRpc.merge(ShotsRpc);

export {
  FakeAppRefused,
  FakeAppSchema,
  FakeAppsRpc,
  KnownFakeAppsSchema,
  RecentFakeAppSchema,
  StartEventSchema,
} from './fake-apps.js';
export {
  AppShotsSchema,
  AskedShotsSchema,
  NamedStorySchema,
  ShotEventSchema,
  ShotSizeSchema,
  ShotsError,
  ShotsRpc,
  hiddenTabName,
  isHiddenTab,
  sizes,
} from './shots.js';

export type {
  FakeApp,
  KnownFakeApps,
  RecentFakeApp,
  StartEvent,
} from './fake-apps.js';
export type {
  AppShots,
  AskedShots,
  NamedStory,
  Run,
  Shot,
  ShotEvent,
  ShotSize,
} from './shots.js';
