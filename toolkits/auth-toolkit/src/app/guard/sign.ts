import type { Effect } from 'effect';

import type { Unauthenticated } from './errors.js';
import { EXPECT_USER } from './headers.js';

export type Signature<R> = Effect.Effect<
  Readonly<Record<string, string>>,
  Unauthenticated,
  R
>;

export const bearer = (token: string): Readonly<Record<string, string>> => ({
  authorization: `Bearer ${token}`,
});

export const expectUser = (
  userId: string,
): Readonly<Record<string, string>> => ({ [EXPECT_USER]: userId });
