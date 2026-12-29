import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Run } from '../shape.js';

export const runFileIn = (folder: string) => join(folder, 'run.json');

export const keep = Command.make('keep', {
  args: {
    kept: Schema.Array(Schema.Struct({ folder: Schema.String, run: Run })),
  },
  run: ({ kept }) =>
    Effect.sync(() => {
      for (const { folder, run } of kept) {
        const file = runFileIn(folder);
        mkdirSync(folder, { recursive: true });
        writeFileSync(`${file}.next`, JSON.stringify(run, null, 2));
        renameSync(`${file}.next`, file);
      }
      return { _tag: 'Kept' as const, ids: kept.map(({ run }) => run.id) };
    }),
});
