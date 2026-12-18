import { KabukiRpc } from './kabuki.js';
import { ProjectsRpc } from './projects.js';

export const RPC_PATH = '/rpc';

export const DevtoolsRpc = ProjectsRpc.merge(KabukiRpc);

export {
  RunSchema,
  ShotEventSchema,
  ShotSizeSchema,
  ShotsError,
  sizes,
} from './shots.js';
export { KabukiRpc } from './kabuki.js';
export {
  ProjectRefused,
  ProjectSchema,
  ProjectsRpc,
  WorktreeSchema,
} from './projects.js';

export type { Run, ShotEvent, ShotSize } from './shots.js';
export type { Project, Worktree } from './projects.js';
