import type { Out as AntigravityOut } from '@kestack/ai-toolkit/harness/antigravity';
import type { Out as ClaudeOut } from '@kestack/ai-toolkit/harness/claude';
import type { Out as CodexOut } from '@kestack/ai-toolkit/harness/codex';
import type { Reply } from '@kestack/ai-toolkit/projection';
import { Context, type Effect, type Stream } from 'effect';
import type {
  Harness,
  HarnessCard,
  HarnessFailed,
  HarnessNotEnabled,
  HarnessNotReady,
  Settings,
  Skill,
} from '../../../../plugin.ts';

export class Harnesses extends Context.Service<Harnesses, HarnessesService>()(
  'Code/server/Harnesses',
) {
  static readonly COMMANDS = {
    claude: 'claude',
    codex: 'codex',
    antigravity: 'agy',
  } as const;
}

export interface HarnessesService {
  readonly cards: Stream.Stream<ReadonlyArray<HarnessCard>>;
  readonly check: Effect.Effect<void>;
  readonly enable: (
    harness: Harness,
  ) => Effect.Effect<HarnessCard, HarnessNotReady>;
  readonly disable: (harness: Harness) => Effect.Effect<HarnessCard>;
  readonly isEnabled: (harness: Harness) => Effect.Effect<boolean>;
  readonly autoMode: (
    harness: Harness,
    model: string,
  ) => Effect.Effect<boolean>;
  readonly test: (
    harness: Harness,
  ) => Effect.Effect<string, HarnessNotEnabled | HarnessFailed>;
  readonly ask: (
    harness: Harness,
    cwd: string,
    prompt: string,
  ) => Effect.Effect<string, string>;
  readonly drivers: Drivers;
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
