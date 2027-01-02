import { Effect } from 'effect';
import type { Prompt } from '../shape.ts';

export const notSent =
  (prompt: Prompt) =>
  ({ message }: { readonly message: string }) =>
    Effect.succeed({ _tag: 'NotSent', ...prompt, why: message } as const);
