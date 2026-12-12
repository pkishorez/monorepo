import { Effect } from 'effect';
import { FAKE_DOMAIN } from './token.js';

export const FAKE_MARK = 'kestack-fake';

let warned = false;

export const warn = Effect.suspend(() => {
  if (warned) return Effect.void;
  warned = true;
  return Effect.logWarning(
    `${FAKE_MARK}: anyone may sign in as any @${FAKE_DOMAIN} User. Never in production.`,
  );
});
