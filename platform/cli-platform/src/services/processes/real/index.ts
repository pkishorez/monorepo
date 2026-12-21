import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { createInterface } from 'node:readline';
import type { Readable } from 'node:stream';
import { Deferred, Effect, Layer } from 'effect';
import type { Duration } from 'effect';
import { Processes } from '../contract/index.ts';
import type { NodeProgram } from '../contract/index.ts';

const HOST = '127.0.0.1';
const REMEMBERED_LINES = 20;
const FOR_LAST_WORDS = 200;

const passedOn = (passOn: NodeProgram['passOn']) =>
  passOn === 'everything'
    ? { ...process.env }
    : Object.fromEntries(
        passOn.flatMap((name) => {
          const value = process.env[name];
          return value === undefined ? [] : [[name, value]];
        }),
      );

const started = ({ name, file, env, passOn }: NodeProgram) => {
  const child = spawn(process.execPath, [file], {
    env: { ...passedOn(passOn), ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const lines: Array<string> = [];
  const ended = Deferred.makeUnsafe<string>();
  const follow = (from: Readable) =>
    createInterface({ input: from }).on('line', (line) => {
      process.stdout.write(`[${name}] ${line}\n`);
      lines.push(line);
      if (lines.length > REMEMBERED_LINES) lines.shift();
    });
  follow(child.stdout);
  follow(child.stderr);
  const end = (why: string) =>
    Deferred.doneUnsafe(ended, Effect.succeed([why, ...lines].join('\n')));
  child.on('error', ({ message }) => end(message));
  child.on('exit', (code, signal) =>
    setTimeout(
      () => end(`${name} stopped by itself (${signal ?? code})`),
      FOR_LAST_WORDS,
    ),
  );
  return { child, ended: Deferred.await(ended) };
};

const stop =
  (within: Duration.Input) =>
  ({
    child,
    ended,
  }: {
    readonly child: ChildProcess;
    readonly ended: Effect.Effect<string>;
  }) =>
    Effect.gen(function* () {
      child.kill('SIGTERM');
      yield* Effect.timeoutOrElse(ended, {
        duration: within,
        orElse: () => {
          child.kill('SIGKILL');
          return ended;
        },
      });
    });

const freePort = Effect.callback<number>((resume) => {
  const server = createServer();
  server.listen(0, HOST, () => {
    const { port } = server.address() as AddressInfo;
    server.close(() => resume(Effect.succeed(port)));
  });
});

export const processesLayer = Layer.succeed(Processes)({
  host: HOST,
  freePort,
  start: (program) =>
    Effect.map(
      Effect.acquireRelease(
        Effect.sync(() => started(program)),
        stop(program.stopWithin),
      ),
      ({ ended }) => ({ ended }),
    ),
});
