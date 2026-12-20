import { FakeAppsRpc } from './fake-apps.js';
import { ProjectsRpc } from './projects.js';
import { ShotsRpc } from './shots.js';

export const RPC_PATH = '/rpc';

export const DevtoolsRpc = FakeAppsRpc.merge(ProjectsRpc, ShotsRpc);

export {
  FakeAppRefused,
  FakeAppSchema,
  FakeAppsRpc,
  KnownFakeAppsSchema,
  KeptFakeAppSchema,
  StartEventSchema,
  WhereSchema,
} from './fake-apps.js';
export {
  FolderListSchema,
  FolderRefused,
  FolderSchema,
  PackageSchema,
  PackagesSchema,
  ProjectSchema,
  ProjectsRpc,
  WorktreeSchema,
  WorktreesSchema,
} from './projects.js';
export {
  NamedSceneSchema,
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
  KeptFakeApp,
  StartEvent,
  Where,
} from './fake-apps.js';
export type {
  Folder,
  FolderList,
  Package,
  Packages,
  Project,
  Worktree,
  Worktrees,
} from './projects.js';
export type { NamedScene, Run, ShotEvent, ShotSize } from './shots.js';
