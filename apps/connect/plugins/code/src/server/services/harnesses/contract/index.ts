import type { Out as AntigravityOut } from '@kestack/ai-toolkit/harness/antigravity';
import type { Out as ClaudeOut } from '@kestack/ai-toolkit/harness/claude';
import type { Out as CodexOut } from '@kestack/ai-toolkit/harness/codex';
import type { Reply } from '@kestack/ai-toolkit/projection';
import { Context, type Effect, type Stream } from 'effect';
import type {
  Found,
  Harness,
  Model,
  Settings,
  Skill,
} from '../../../../contract/index.ts';

export class Harnesses extends Context.Service<Harnesses, HarnessesService>()(
  'Code/server/Harnesses',
) {
  static readonly COMMANDS = {
    claude: 'claude',
    codex: 'codex',
    antigravity: 'agy',
  } as const;

  static readonly HINTS: Readonly<
    Record<Harness, { readonly install: string; readonly signIn: string }>
  > = {
    claude: {
      install: 'Install Claude Code from https://claude.com/claude-code',
      signIn: 'claude auth login',
    },
    codex: {
      install: 'npm install -g @openai/codex',
      signIn: 'codex login',
    },
    antigravity: {
      install: 'Install the Antigravity CLI so that agy is on the PATH',
      signIn: 'agy',
    },
  };
}

export interface HarnessesService {
  readonly found: (harness: Harness) => Effect.Effect<Detected>;
  readonly ask: (
    harness: Harness,
    cwd: string,
    prompt: string,
  ) => Effect.Effect<string, string>;
  readonly drivers: Drivers;
}

export interface Detected {
  readonly found: Found;
  readonly models: ReadonlyArray<Model>;
}

export type Drivers = Readonly<Record<Harness, Driver>>;

export type Out = ClaudeOut | CodexOut | AntigravityOut;

export interface Picture {
  readonly mediaType: string;
  readonly data: string;
  readonly path: string;
}

export interface Turn {
  readonly folder: string;
  readonly text: string;
  readonly images: ReadonlyArray<Picture>;
  readonly settings: Settings;
}

export interface Point {
  readonly native: string;
  readonly at: string | null;
}

export type Answered = 'answered' | 'notAsked' | { readonly why: string };

export interface Driver {
  readonly create: (turn: Turn) => Stream.Stream<Out, string>;
  readonly send: (
    native: string,
    turn: Turn,
    mode: 'queue' | 'steer',
  ) => Stream.Stream<Out, string>;
  readonly fork:
    | ((from: Point, turn: Turn) => Stream.Stream<Out, string>)
    | null;
  readonly aside:
    | ((
        from: Point,
        folder: string,
        question: string,
        settings: Settings,
      ) => Effect.Effect<string, string>)
    | null;
  readonly cancel: (native: string) => Effect.Effect<void>;
  readonly questions: (native: string) => Stream.Stream<ReadonlyArray<string>>;
  readonly answer: (
    native: string,
    request: string,
    reply: Reply,
  ) => Effect.Effect<Answered>;
  readonly apply: (native: string, settings: Settings) => Effect.Effect<void>;
  readonly skills: (
    folder: string,
  ) => Effect.Effect<ReadonlyArray<Skill>, string>;
}
