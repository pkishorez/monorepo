import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { Effect, Layer, Redacted } from 'effect';
import { Plugin } from '@kestack/connect-plugin/server';
import { Key } from '../contract/index.ts';

const value: Effect.Effect<string | undefined> = Plugin.key('openrouter').pipe(
  Effect.map((key) => Redacted.value(key).trim() || undefined),
  Effect.orElseSucceed(() => undefined),
);

export const keyAt = (root: string) =>
  Layer.effect(
    Key,
    Effect.as(
      Effect.sync(() => rmSync(join(root, 'openrouter.key'), { force: true })),
      Key.of({
        value,
        state: Effect.map(value, (key) => (key ? 'saved' : 'missing')),
      }),
    ),
  );
