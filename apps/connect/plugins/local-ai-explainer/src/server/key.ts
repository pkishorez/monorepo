import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { Effect, Redacted } from 'effect';
import { Plugin } from '@kestack/connect-plugin/server';
import type { KeyState } from '../actions.ts';

export const KEYS_PLACE = 'Settings → Computers → Keys';

export const openRouterKey: Effect.Effect<string | undefined> = Plugin.key(
  'openrouter',
).pipe(
  Effect.map((key) => Redacted.value(key).trim() || undefined),
  Effect.orElseSucceed(() => undefined),
);

export const keyState: Effect.Effect<typeof KeyState.Type> = Effect.map(
  openRouterKey,
  (key) => (key ? 'saved' : 'missing'),
);

export const forgetOldKey = (root: string) =>
  Effect.sync(() => rmSync(join(root, 'openrouter.key'), { force: true }));
