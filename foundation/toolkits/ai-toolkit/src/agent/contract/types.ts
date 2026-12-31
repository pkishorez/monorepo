import type { Duration, Effect } from 'effect';
import type {
  Antigravity,
  ConfigValue,
  Flags,
} from '../../harness/antigravity/contract/index.ts';
import type {
  Claude,
  ClaudeOptions,
} from '../../harness/claude/contract/index.ts';
import type {
  Codex,
  ThreadStartParams,
  TurnInput,
} from '../../harness/codex/contract/index.ts';
import type {
  OpenCode,
  SessionOptions,
} from '../../harness/opencode/contract/index.ts';
import type { Outcome, Question, Reply } from '../../projection/index.ts';

export interface Clients {
  readonly claude: Claude['Service'];
  readonly codex: Codex['Service'];
  readonly opencode: OpenCode['Service'];
  readonly antigravity: Antigravity['Service'];
}

export type Harness = keyof Clients;

export type Client = Clients[Harness];

export interface Natives {
  readonly claude: ClaudeOptions;
  readonly codex: {
    readonly thread?: Pick<
      ThreadStartParams,
      | 'cwd'
      | 'config'
      | 'sandbox'
      | 'approvalPolicy'
      | 'approvalsReviewer'
      | 'model'
      | 'developerInstructions'
    >;
    readonly turn?: Partial<TurnInput>;
  };
  readonly opencode: SessionOptions;
  readonly antigravity: {
    readonly config?: ReadonlyArray<ConfigValue>;
    readonly flags?: Flags;
  };
}

export type Level = 'ask' | 'edits' | 'auto' | 'full';

export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export type McpServer =
  | {
      readonly command: string;
      readonly args?: ReadonlyArray<string>;
      readonly env?: Readonly<Record<string, string>>;
    }
  | {
      readonly url: string;
      readonly headers?: Readonly<Record<string, string>>;
      readonly callTimeout?: Duration.Input;
    };

export interface Setup {
  readonly defaults?: 'user' | 'none';
  readonly skills?: ReadonlyArray<string>;
  readonly mcp?: Readonly<Record<string, McpServer>>;
  readonly instructions?: string;
}

export interface Policy {
  readonly level: Level;
  readonly plan?: boolean;
}

export interface Model {
  readonly id?: string;
  readonly effort?: Effort;
  readonly speed?: string;
}

export interface Image {
  readonly mediaType: string;
  readonly data: string;
}

export interface StartInput<H extends Harness = Harness> {
  readonly cwd: string;
  readonly prompt: string;
  readonly images?: ReadonlyArray<Image>;
  readonly setup?: Setup;
  readonly policy?: Policy;
  readonly model?: Model;
  readonly native?: Natives[H];
}

export type Mode = 'queue' | 'steer';

export interface SendInput<H extends Harness = Harness> extends StartInput<H> {
  readonly session: string;
  readonly mode?: Mode;
}

export interface ForkInput<H extends Harness = Harness> extends StartInput<H> {
  readonly session: string;
  readonly at?: string;
}

export interface AskInput<H extends Harness = Harness> extends StartInput<H> {
  readonly onRequest: (question: Question) => Effect.Effect<Reply>;
}

export interface Started {
  readonly session: string;
  readonly run: string;
}

export interface Answer {
  readonly session: string;
  readonly status: Outcome;
  readonly text: string;
  readonly error?: string;
}

export interface Capabilities {
  readonly steer: boolean;
  readonly fork: 'any' | 'last';
  readonly jobs: boolean;
  readonly always: boolean;
  readonly elicitation: boolean;
  readonly plan: boolean;
  readonly levels: ReadonlyArray<Level>;
  readonly clean: {
    readonly settings: boolean;
    readonly skills: boolean;
    readonly mcp: boolean;
  };
}

export interface Speed {
  readonly id: string;
  readonly name: string;
}

export interface ModelInfo {
  readonly id: string;
  readonly name: string;
  readonly efforts: ReadonlyArray<Effort>;
  readonly speeds: ReadonlyArray<Speed>;
  readonly default: boolean;
}

export type Status =
  | { readonly installed: false }
  | {
      readonly installed: true;
      readonly version?: string;
      readonly signedIn: boolean | 'unknown';
      readonly account?: string;
      readonly plan?: string;
      readonly models: ReadonlyArray<ModelInfo>;
    };
