import { appendFileSync } from 'node:fs';
import { Effect } from 'effect';
import { CliPlatform } from '../../cli-platform.ts';
import { Folder, SingleInstance } from '../../index.ts';

declare const VERSION: string;

const [app = '', environment = ''] = process.argv.slice(2);

const program = Effect.gen(function* () {
  const folder = yield* Folder;
  yield* (yield* SingleInstance).claim;
  const seen = {
    version: VERSION,
    pid: process.pid,
    node: process.version,
    execPath: process.execPath,
    args: process.argv.slice(2),
  };
  appendFileSync(yield* folder.path('seen.jsonl'), `${JSON.stringify(seen)}\n`);
  yield* Effect.never;
});

await Effect.runPromise(
  Effect.scoped(program).pipe(
    Effect.provide(CliPlatform.layer({ app, environment })),
  ),
);
