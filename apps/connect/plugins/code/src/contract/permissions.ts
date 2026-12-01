import type { PermissionMode } from '@anthropic-ai/claude-agent-sdk';
import type { PromptInput } from '@kestack/ai-toolkit/harness/antigravity';
import type { CreateInput as CodexCreateInput } from '@kestack/ai-toolkit/harness/codex';
import { Schema } from 'effect';
import type { Harness } from './harnesses.ts';

export const LEVELS = ['ask', 'auto', 'full'] as const;

export const Level = Schema.Literals(LEVELS);
export type Level = typeof Level.Type;

export const DEFAULT_LEVEL: Level = 'auto';

export const LEVEL_NAMES: Readonly<Record<Level, string>> = {
  ask: 'Ask',
  auto: 'Auto',
  full: 'Full access',
};

export const LEVEL_ABOUT: Readonly<Record<Level, string>> = {
  ask: 'Reads and plans; changes nothing.',
  auto: 'Edits the folder and runs safe commands; asks before the rest.',
  full: 'Does anything without asking.',
};

export interface ClaudePermission {
  readonly permissionMode: PermissionMode;
  readonly allowDangerouslySkipPermissions?: true;
}

type CodexThread = NonNullable<CodexCreateInput['thread']>;

export interface CodexPermission {
  readonly sandbox: NonNullable<CodexThread['sandbox']>;
  readonly approvalPolicy: NonNullable<CodexThread['approvalPolicy']>;
  readonly approvalsReviewer?: NonNullable<CodexThread['approvalsReviewer']>;
}

export interface AntigravityPermission {
  readonly mode: NonNullable<PromptInput['mode']>;
}

export interface Permissions {
  readonly claude: Readonly<Record<Level, ClaudePermission>>;
  readonly codex: Readonly<Record<Level, CodexPermission>>;
  readonly antigravity: Readonly<Partial<Record<Level, AntigravityPermission>>>;
}

export const PERMISSIONS: Permissions = {
  claude: {
    ask: { permissionMode: 'plan' },
    auto: { permissionMode: 'auto' },
    full: {
      permissionMode: 'bypassPermissions',
      allowDangerouslySkipPermissions: true,
    },
  },
  codex: {
    ask: { sandbox: 'read-only', approvalPolicy: 'on-request' },
    auto: {
      sandbox: 'workspace-write',
      approvalPolicy: 'on-request',
      approvalsReviewer: 'auto_review',
    },
    full: { sandbox: 'danger-full-access', approvalPolicy: 'never' },
  },
  antigravity: {
    ask: { mode: 'plan' },
    auto: { mode: 'auto' },
  },
};

export const CLAUDE_WITHOUT_AUTO: ClaudePermission = {
  permissionMode: 'acceptEdits',
};

export const levelsOf = (harness: Harness): ReadonlyArray<Level> =>
  LEVELS.filter((level) => PERMISSIONS[harness][level] !== undefined);

export const claudePermission = (
  level: Level,
  autoMode: boolean,
): ClaudePermission =>
  level === 'auto' && !autoMode
    ? CLAUDE_WITHOUT_AUTO
    : PERMISSIONS.claude[level];
