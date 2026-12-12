import type { Data, Duration, Effect } from 'effect';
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
import type { Item, Reply } from '../../projection/index.ts';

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
}

export interface Image {
  readonly mediaType: string;
  readonly data: string;
}

export interface Batching {
  readonly words: number;
  readonly every: Duration.Input;
}

export interface RunInput<H extends Harness = Harness> {
  readonly cwd: string;
  readonly prompt: string;
  readonly images?: ReadonlyArray<Image>;
  readonly setup?: Setup;
  readonly policy?: Policy;
  readonly model?: Model;
  readonly stream?: Batching | 'raw';
  readonly native?: Natives[H];
}

export type Mode = 'queue' | 'steer';

export interface SendInput<H extends Harness = Harness> extends RunInput<H> {
  readonly session: string;
  readonly mode?: Mode;
}

export interface ForkInput<H extends Harness = Harness> extends RunInput<H> {
  readonly session: string;
  readonly at?: string;
}

export interface AskInput<H extends Harness = Harness> extends RunInput<H> {
  readonly onRequest: (request: Request) => Effect.Effect<Reply>;
}

export interface Request {
  readonly id: string;
  readonly kind: 'approval' | 'question';
  readonly title: string;
  readonly detail?: string;
  readonly call?: string;
  readonly items: ReadonlyArray<Item>;
  readonly native: unknown;
}

export type Channel = 'text' | 'reasoning';

export type Outcome = 'completed' | 'cancelled' | 'failed';

export type Event = Data.TaggedEnum<{
  Started: { readonly session: string };
  Queued: { readonly position: number };
  Prompted: {
    readonly prompt: string;
    readonly images: ReadonlyArray<Image>;
  };
  Record: { readonly record: unknown };
  Text: {
    readonly block: string;
    readonly channel: Channel;
    readonly agent: string | null;
    readonly offset: number;
    readonly text: string;
  };
  Requested: { readonly request: Request };
  Answered: { readonly request: string; readonly reply: Reply };
  Expired: { readonly request: string };
  Steered: { readonly message: unknown };
  Drift: { readonly block: string; readonly text: string };
  Ended: {
    readonly status: Outcome;
    readonly at?: string;
    readonly error?: string;
    readonly text?: string;
    readonly native: unknown;
  };
}>;

export interface Entry {
  readonly v: 1;
  readonly harness: Harness;
  readonly session: string;
  readonly at: number;
  readonly event: Event;
}

export interface Live {
  readonly session: string;
  readonly harness: Harness;
  readonly running: boolean;
  readonly requests: ReadonlyArray<Request>;
}

export interface Answer {
  readonly session: string;
  readonly status: Outcome;
  readonly text: string;
  readonly error?: string;
}

export interface Capabilities {
  readonly steer: boolean;
  readonly fork: boolean;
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

export interface ModelInfo {
  readonly id: string;
  readonly name: string;
  readonly efforts: ReadonlyArray<Effort>;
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
