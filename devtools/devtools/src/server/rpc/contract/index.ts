import { FakeAppsRpc } from './fake-apps.js';
import { ShotsRpc } from './shots.js';

export const RPC_PATH = '/rpc';

export const DevtoolsRpc = FakeAppsRpc.merge(ShotsRpc);

export {
  FakeAppRefused,
  FakeAppSchema,
  FakeAppsRpc,
  StartEventSchema,
} from './fake-apps.js';
export {
  NamedStorySchema,
  ShotEventSchema,
  ShotSizeSchema,
  ShotsError,
  ShotsRpc,
  sizes,
} from './shots.js';

export type { FakeApp, StartEvent } from './fake-apps.js';
export type { NamedStory, Run, ShotEvent, ShotSize } from './shots.js';
