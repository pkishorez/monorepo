import { Plugin } from '@kestack/connect-plugin';
import { HarnessesApi } from './harnesses.ts';
import { ProjectsApi } from './projects.ts';
import { SessionsApi } from './sessions.ts';

export {
  FolderExists,
  FolderNotFound,
  FolderUnreadable,
  GitFailed,
  HarnessFailed,
  HarnessNotEnabled,
  HarnessNotReady,
  InvalidFolderName,
  NotForkable,
  OutsideHome,
  ProjectNotFound,
  QuestionNotAsked,
  SessionNotFound,
  SwitchNotConfirmed,
  WhereBlocked,
} from './errors.ts';
export {
  DEFAULT_MODEL,
  Effort,
  EFFORTS,
  FORKS,
  Found,
  Harness,
  HARNESS_NAMES,
  HarnessCard,
  HARNESSES,
  HarnessesApi,
  Model,
  MODELS,
  Skill,
  SKILL_SOURCES,
  SkillSource,
} from './harnesses.ts';
export {
  CLAUDE_WITHOUT_AUTO,
  claudePermission,
  DEFAULT_LEVEL,
  Level,
  LEVEL_ABOUT,
  LEVEL_NAMES,
  LEVELS,
  levelsOf,
  PERMISSIONS,
} from './permissions.ts';
export {
  Branch,
  Branches,
  Folder,
  FolderListing,
  Project,
  ProjectsApi,
  Where,
} from './projects.ts';
export {
  Attachment,
  ForkedFrom,
  LiveBatch,
  MessagePage,
  PAGE,
  Prompt,
  PROMPT_MAX,
  Session,
  SessionsApi,
  SessionState,
  Settings,
  START_STEPS,
  StartStep,
  WHOLE,
} from './sessions.ts';

export const CodeApi = HarnessesApi.merge(ProjectsApi, SessionsApi);

export const CodePlugin = Plugin.define({
  name: 'code',
  title: 'Code',
  about:
    'Real coding work with Claude Code, Codex or Antigravity in a folder on one Computer, as Sessions you steer, fork and settle.',
  api: CodeApi,
});

export type {
  AntigravityPermission,
  ClaudePermission,
  CodexPermission,
  Permissions,
} from './permissions.ts';
