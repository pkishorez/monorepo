import type {
  CanUseTool,
  ElicitationRequest,
  McpServerStatus,
  SDKControlGetContextUsageResponse,
  SDKControlGetUsageResponse,
  SDKControlInitializeResponse,
  SDKMessage,
} from '@anthropic-ai/claude-agent-sdk';
import answersJson from './answers.json' with { type: 'json' };
import background from './background.json' with { type: 'json' };
import cancel from './cancel.json' with { type: 'json' };
import create from './create.json' with { type: 'json' };
import elicitation from './elicitation.json' with { type: 'json' };
import fork from './fork.json' with { type: 'json' };
import permission from './permission.json' with { type: 'json' };
import question from './question.json' with { type: 'json' };
import send from './send.json' with { type: 'json' };
import steer from './steer.json' with { type: 'json' };
import structured from './structured.json' with { type: 'json' };
import subagent from './subagent.json' with { type: 'json' };

const recordingOf = (json: object): Recording => json as Recording;

const answersOf = (json: object): Answers => json as Answers;

const recorded: ReadonlyArray<Recording> = [
  create,
  send,
  fork,
  steer,
  permission,
  question,
  cancel,
  structured,
  elicitation,
  background,
  subagent,
].map(recordingOf);

const wakesAt = recordingOf(background).entries.findLastIndex(
  (entry) =>
    'message' in entry &&
    entry.message.type === 'system' &&
    entry.message.subtype === 'init',
);

export const recordings: ReadonlyArray<Recording> = [
  ...recorded,
  {
    name: 'job',
    entries: recordingOf(background).entries.slice(0, wakesAt),
  },
  {
    name: 'wakes',
    entries: recordingOf(background).entries.slice(wakesAt, wakesAt + 1),
  },
];

export const answers: Answers = answersOf(answersJson);

export interface RequestEntry {
  readonly request: {
    readonly toolName: string;
    readonly input: Record<string, unknown>;
    readonly options: Omit<Parameters<CanUseTool>[2], 'signal'>;
  };
}
export type RecordingEntry =
  | { readonly message: SDKMessage }
  | RequestEntry
  | {
      readonly elicitation: {
        readonly request: ElicitationRequest;
        readonly requestId: string;
      };
    }
  | { readonly exit: string }
  | { readonly wait: number };
export interface Recording {
  readonly name: string;
  readonly entries: ReadonlyArray<RecordingEntry>;
}
export interface Answers {
  readonly initialization: SDKControlInitializeResponse;
  readonly contextUsage: SDKControlGetContextUsageResponse;
  readonly mcpServerStatus: ReadonlyArray<McpServerStatus>;
  readonly usage: SDKControlGetUsageResponse;
}
