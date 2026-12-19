import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { createInterface } from 'node:readline';
import type { Readable } from 'node:stream';
import { Deferred, Effect, Layer, Semaphore } from 'effect';
import { ConnectProcess } from '../contract/index.ts';

const REMEMBERED_LINES = 20;
const FOR_LAST_WORDS = 200;
const TO_STOP = '1 minute';

const started = (file: string, env: { readonly [name: string]: string }) => {
  const child = spawn(process.execPath, [file], {
    env: { ...process.env, PORT: '0', ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const lines: Array<string> = [];
  const ended = Deferred.makeUnsafe<string>();
  const remember = (line: string) => {
    lines.push(line);
    if (lines.length > REMEMBERED_LINES) lines.shift();
  };
  const follow = (from: Readable) =>
    createInterface({ input: from }).on('line', (line) => {
      process.stdout.write(`${line}\n`);
      remember(line);
    });
  follow(child.stdout);
  follow(child.stderr);
  const end = (why: string) =>
    Deferred.doneUnsafe(ended, Effect.succeed([why, ...lines].join('\n')));
  child.on('error', ({ message }) => end(message));
  child.on('exit', (code, signal) =>
    setTimeout(
      () => end(`Connect stopped by itself (${signal ?? code})`),
      FOR_LAST_WORDS,
    ),
  );
  return { child, ended: Deferred.await(ended) };
};

const stop = ({
  child,
  ended,
}: {
  readonly child: ChildProcess;
  readonly ended: Effect.Effect<string>;
}) =>
  Effect.gen(function* () {
    child.kill('SIGTERM');
    yield* Effect.timeoutOrElse(ended, {
      duration: TO_STOP,
      orElse: () => {
        child.kill('SIGKILL');
        return ended;
      },
    });
  });

export const connectProcessLayer = Layer.effect(ConnectProcess)(
  Effect.map(Semaphore.make(1), (oneAtATime) => ({
    start: ({ file, env }) =>
      Effect.gen(function* () {
        yield* oneAtATime.takeScoped(1);
        return yield* Effect.acquireRelease(
          Effect.sync(() => started(file, env)),
          stop,
        );
      }),
  })),
);
