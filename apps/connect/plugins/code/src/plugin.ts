import { Plugin } from '@kestack/connect-plugin';
import { HarnessesApi } from './contract/harnesses.ts';
import { ProjectsApi } from './contract/projects.ts';
import { SessionsApi } from './contract/sessions.ts';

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
} from './contract/errors.ts';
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
} from './contract/harnesses.ts';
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
} from './contract/permissions.ts';
export {
  Branch,
  Branches,
  Folder,
  FolderListing,
  Project,
  ProjectsApi,
  Where,
} from './contract/projects.ts';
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
} from './contract/sessions.ts';
export type {
  AntigravityPermission,
  ClaudePermission,
  CodexPermission,
  Permissions,
} from './contract/permissions.ts';

export const CodeApi = HarnessesApi.merge(ProjectsApi, SessionsApi);

export const CodePlugin = Plugin.define({
  name: 'code',
  title: 'Code',
  about:
    'Real coding work with Claude Code, Codex or Antigravity in a folder on one Computer, as Sessions you steer, fork and settle.',
  api: CodeApi,
});
