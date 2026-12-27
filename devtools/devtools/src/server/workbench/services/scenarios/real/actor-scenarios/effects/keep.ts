import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Run } from '../shape.js';

export const runFileIn = (folder: string) => join(folder, 'run.json');

export const keep = Command.make('keep', {
  args: { folder: Schema.String, run: Run },
  run: ({ folder, run }) =>
    Effect.sync(() => {
      const file = runFileIn(folder);
      mkdirSync(folder, { recursive: true });
      writeFileSync(`${file}.next`, JSON.stringify(run, null, 2));
      renameSync(`${file}.next`, file);
    }),
});
