import type { Out as AntigravityOut } from '@kestack/ai-toolkit/harness/antigravity';
import type { Out as ClaudeOut } from '@kestack/ai-toolkit/harness/claude';
import type { Out as CodexOut } from '@kestack/ai-toolkit/harness/codex';
import type { Reply } from '@kestack/ai-toolkit/projection';
import type { Effect, Stream } from 'effect';
import type { Settings, Skill } from '../../../plugin.ts';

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

const ASIDE =
  'A side question about this conversation follows. Answer it from what you already know here. Do not continue or change the task, and do not use any tools.';

export const asideText = (question: string) => `${ASIDE}\n\n${question}`;

export const CANNOT = 'Code cannot answer this kind of request.';

export const why = (error: { readonly message: string } | string) =>
  typeof error === 'string' ? error : error.message;
