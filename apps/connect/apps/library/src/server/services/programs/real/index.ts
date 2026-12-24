import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import type { Readable } from 'node:stream';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Deferred, Effect, Layer, Stream } from 'effect';
import { makeClaude } from '@kestack/ai-toolkit/harness/claude/real';
import { Programs, ToolGone } from '../contract/index.ts';
import type { Ended, Heard, Program, ToolFound } from '../contract/index.ts';
import { envForPrograms } from './env.ts';
import { fixFor } from './fix.ts';

const ERRORS_KEPT = 12;
const GRACE = '3 seconds';
const CHECK_WITHIN = '30 seconds';

interface Running {
  readonly child: ChildProcess;
  readonly errors: ReadonlyArray<string>;
  readonly ended: Effect.Effect<Ended, ToolGone>;
}

const programTool = ({ command }: Program) =>
  command === 'yt-dlp' ? 'yt-dlp' : 'ffmpeg';

const linesIn = (from: Readable) =>
  Stream.fromAsyncIterable(from as AsyncIterable<Buffer>, () => null).pipe(
    Stream.catch(() => Stream.empty),
    Stream.decodeText,
    Stream.splitLines,
  );

const signal = ({ pid }: ChildProcess, name: NodeJS.Signals) =>
  Effect.sync(() => {
    if (pid === undefined) return;
    try {
      process.kill(-pid, name);
    } catch {
      return;
    }
  });

const stop = ({ child, ended }: Running) =>
  Effect.gen(function* () {
    if (child.exitCode !== null || child.signalCode !== null) return;
    yield* signal(child, 'SIGTERM');
    yield* Effect.exit(ended).pipe(
      Effect.timeoutOrElse({
        duration: GRACE,
        orElse: () =>
          Effect.andThen(signal(child, 'SIGKILL'), Effect.exit(ended)),
      }),
    );
  });

const started = (program: Program, stdin: 'ignore' | 'pipe') =>
  Effect.acquireRelease(
    Effect.sync((): Running => {
      const child = spawn(program.command, [...program.args], {
        detached: true,
        env: envForPrograms(),
        stdio: [stdin, 'pipe', 'pipe'],
      });
      const errors: Array<string> = [];
      const ended = Deferred.makeUnsafe<Ended, ToolGone>();
      child.on('error', () => {
        if (child.pid === undefined)
          Deferred.doneUnsafe(
            ended,
            Effect.fail(
              new ToolGone({ tool: programTool(program), state: 'Missing' }),
            ),
          );
      });
      child.on('close', (code) =>
        Deferred.doneUnsafe(ended, Effect.succeed({ code: code ?? 1, errors })),
      );
      return { child, errors, ended: Deferred.await(ended) };
    }),
    stop,
  ).pipe(
    Effect.tap(({ child, errors }) =>
      Effect.forkScoped(
        Stream.runForEach(linesIn(child.stderr!), (line) =>
          Effect.sync(() => {
            if (line.trim() === '') return;
            (errors as Array<string>).push(line);
            if (errors.length > ERRORS_KEPT) (errors as Array<string>).shift();
          }),
        ),
      ),
    ),
  );

const run = <R = never>(program: Program, heard: Heard<R> = {}) =>
  Effect.scoped(
    Effect.gen(function* () {
      const { child, ended } = yield* started(program, 'ignore');
      const { chunk, line } = heard;
      const out = child.stdout!;
      yield* chunk === undefined
        ? Stream.runForEach(linesIn(out), line ?? (() => Effect.void))
        : Stream.fromAsyncIterable(
            out as AsyncIterable<Buffer>,
            () => null,
          ).pipe(
            Stream.catch(() => Stream.empty),
            Stream.runForEach(chunk),
          );
      return yield* ended;
    }),
  );

const pipe = (
  from: Program,
  to: Program,
  change: {
    readonly chunk: (bytes: Buffer) => Buffer;
    readonly end: () => Buffer;
  },
) =>
  Effect.scoped(
    Effect.gen(function* () {
      const source = yield* started(from, 'ignore');
      const sink = yield* started(to, 'pipe');
      sink.child.stdout!.resume();
      yield* Effect.forkScoped(
        Effect.ignore(
          Effect.tryPromise(() =>
            pipeline(
              source.child.stdout!,
              new Transform({
                transform: (bytes: Buffer, _, done) =>
                  done(null, change.chunk(bytes)),
                flush: (done) => done(null, change.end()),
              }),
              sink.child.stdin!,
            ),
          ),
        ),
      );
      const [fromEnded, toEnded] = yield* Effect.all(
        [source.ended, sink.ended],
        { concurrency: 2 },
      );
      return { from: fromEnded, to: toEnded };
    }),
  );

const answers = (program: Program) =>
  run(program).pipe(
    Effect.timeout(CHECK_WITHIN),
    Effect.match({
      onSuccess: ({ code }) => code === 0,
      onFailure: () => false,
    }),
  );

const checkFfmpeg = Effect.all([
  answers({ command: 'ffmpeg', args: ['-version'] }),
  answers({ command: 'ffprobe', args: ['-version'] }),
]).pipe(
  Effect.map((found): ToolFound =>
    found.every(Boolean) ? 'Ready' : 'Missing',
  ),
);

const checkClaude = Effect.scoped(
  Effect.gen(function* () {
    const claude = yield* makeClaude({ linger: 0 });
    const { account } = yield* claude.about({
      options: { env: envForPrograms() },
    });
    const ownAccount =
      account.provider === null || account.provider === 'firstParty';
    const signedIn =
      account.email !== null || account.apiKey !== null || !ownAccount;
    return signedIn ? 'Ready' : 'SignedOut';
  }),
).pipe(
  Effect.catch((error) =>
    Effect.as(
      Effect.logWarning('Claude Code did not answer', error),
      'Missing' as const,
    ),
  ),
);

export const programsLayer = Layer.succeed(Programs)({
  check: (tool) => {
    switch (tool) {
      case 'yt-dlp':
        return Effect.map(
          answers({ command: 'yt-dlp', args: ['--version'] }),
          (found) => (found ? 'Ready' : 'Missing'),
        );
      case 'ffmpeg':
        return checkFfmpeg;
      case 'Claude Code':
        return checkClaude;
    }
  },
  fix: (tool, state) => fixFor(process.platform, tool, state),
  env: Effect.sync(envForPrograms),
  run,
  pipe,
});
