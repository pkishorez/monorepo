import { Context } from 'effect';
import type { Effect, Scope } from 'effect';
import type { McpSchema } from 'effect/ai';
import type { ShownCards } from '@kestack/connect-contracts/cards';

export class CardFrames extends Context.Service<
  CardFrames,
  {
    readonly show: (
      card: CardShown,
      into: HTMLElement,
      chat: CardChat,
    ) => Effect.Effect<void, never, Scope.Scope>;
  }
>()('ConnectUi/service/CardFrames') {}

export interface CardShown {
  readonly name: string;
  readonly html: string;
  readonly tool: string;
  readonly shown: ShownCards;
  readonly height: number | null;
}

export interface CardChat {
  readonly call: (
    tool: string,
    args: Readonly<Record<string, unknown>>,
  ) => Effect.Effect<McpSchema.CallToolResult, { readonly message: string }>;
  readonly sized: (height: number) => Effect.Effect<void>;
}
