import type { ChildProcess } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { Deferred, Duration, Effect } from 'effect';
import type { Exited, Running } from '../contract/index.js';

export const LOG_LINES = 50;

export const GRACE = Duration.seconds(10);

const lineSplitter = (emit: (lines: ReadonlyArray<string>) => void) => {
  let rest = '';
  return (chunk: Buffer) => {
    const parts = (rest + chunk.toString('utf8')).split(/\r?\n/);
    rest = parts.pop() ?? '';
    if (parts.length > 0) emit(parts);
  };
};

const exited = (child: ChildProcess) =>
  child.exitCode !== null || child.signalCode !== null;

export const waitExit = (child: ChildProcess, within: Duration.Input) =>
  Effect.callback<boolean>((resume) => {
    if (exited(child)) return resume(Effect.succeed(true));
    const timer = setTimeout(
      () => resume(Effect.succeed(false)),
      Duration.toMillis(Duration.fromInputUnsafe(within)),
    );
    child.once('exit', () => {
      clearTimeout(timer);
      resume(Effect.succeed(true));
    });
  });

export const stopChild = (child: ChildProcess) =>
  Effect.gen(function* () {
    if (exited(child)) return;
    child.kill('SIGTERM');
    if (yield* waitExit(child, GRACE)) return;
    child.kill('SIGKILL');
    yield* waitExit(child, GRACE);
  });

export const watched = (
  child: ChildProcess,
  log: string,
  stop: Effect.Effect<void>,
) =>
  Effect.gen(function* () {
    const done = yield* Deferred.make<Exited>();
    let tail: ReadonlyArray<string> = [];
    const keep = (lines: ReadonlyArray<string>) => {
      appendFileSync(log, lines.map((line) => `${line}\n`).join(''));
      tail = [...tail, ...lines].slice(-LOG_LINES);
    };
    child.stdout?.on('data', lineSplitter(keep));
    child.stderr?.on('data', lineSplitter(keep));
    child.on('error', (error) => keep([`Could not start: ${error.message}`]));
    child.on('close', (code) =>
      Deferred.doneUnsafe(done, Effect.succeed({ code, log: tail })),
    );
    return {
      exited: Deferred.await(done),
      tail: Effect.sync(() => tail),
      stop,
    } satisfies Running;
  });
