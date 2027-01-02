import type { Effect } from 'effect';

/** What an agent is asked, and what it has to work with. */
export interface Asked {
  readonly prompt: string;
  readonly instructions: string | null;
  readonly mcp: Readonly<Record<string, AskedServer>>;
}
export interface AskedServer {
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
}
export type Use =
  | { readonly command: string }
  | {
      readonly server: string;
      readonly tool: string;
      readonly args: Readonly<Record<string, unknown>>;
    };
export interface Used {
  readonly text: string;
  readonly isError?: boolean;
}
/** One of the things an agent asks together. */
export interface Asking {
  readonly question: string;
  readonly options: ReadonlyArray<{
    readonly label: string;
    readonly description?: string;
  }>;
  readonly isMany?: boolean;
}
/** What a stand-in agent can do in one turn, told in its harness's own messages. */
export interface Speaker {
  /** Writes on in the text it is writing. */
  readonly says: (words: string) => Effect.Effect<void>;
  /** Thinks on in the thought it is having. */
  readonly thinks: (words: string) => Effect.Effect<void>;
  /** Uses a tool, which runs for as long as `work` does. */
  readonly uses: <E>(
    use: Use,
    work: Effect.Effect<Used, E>,
  ) => Effect.Effect<Used, E>;
  /** Asks the User all of these at once, and gives the answers by question, or null when they skip it. */
  readonly asks: (
    questions: ReadonlyArray<Asking>,
  ) => Effect.Effect<Readonly<Record<string, string>> | null>;
  /** Plays a recording of the real agent. */
  readonly plays: (recording: string) => Effect.Effect<void>;
}
/** Answers one prompt, and fails with why the turn failed. */
export type Reply = (
  asked: Asked,
  speaker: Speaker,
) => Effect.Effect<void, string>;
