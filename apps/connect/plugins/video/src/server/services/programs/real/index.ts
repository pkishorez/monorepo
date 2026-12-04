import { type ChildProcess, spawn } from 'node:child_process';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Effect, Layer, Queue } from 'effect';
import {
  EdgeFailed,
  type Ended,
  type From,
  Programs,
} from '../contract/index.ts';

const TAIL = 12;

const GRACE = 3_000;

const exited = (child: ChildProcess) =>
  child.exitCode !== null || child.signalCode !== null;

const waitExit = (child: ChildProcess, within: number) =>
  Effect.callback<boolean>((resume) => {
    if (exited(child)) return resume(Effect.succeed(true));
    const timer = setTimeout(() => resume(Effect.succeed(false)), within);
    child.once('exit', () => {
      clearTimeout(timer);
      resume(Effect.succeed(true));
    });
  });

const stop = (child: ChildProcess) =>
  Effect.gen(function* () {
    if (child.pid === undefined || exited(child)) return;
    child.kill('SIGTERM');
    if (yield* waitExit(child, GRACE)) return;
    child.kill('SIGKILL');
    yield* waitExit(child, GRACE);
  });

export const lineSplitter = (emit: (line: string) => void) => {
  let rest = '';
  return {
    chunk: (chunk: Buffer) => {
      const parts = (rest + chunk.toString('utf8')).split(/\r\n|\r|\n/);
      rest = parts.pop() ?? '';
      for (const part of parts) emit(part);
    },
    end: () => {
      if (rest !== '') emit(rest);
      rest = '';
    },
  };
};

const tailKeeper = () => {
  const tail: Array<string> = [];
  return {
    tail,
    keep: (text: string) => {
      if (text.trim() === '') return;
      tail.push(text);
      if (tail.length > TAIL) tail.shift();
    },
  };
};

const started = (
  command: string,
  args: ReadonlyArray<string>,
  stdin: 'ignore' | 'pipe',
) =>
  Effect.acquireRelease(
    Effect.sync(() =>
      spawn(command, [...args], { stdio: [stdin, 'pipe', 'pipe'] }),
    ),
    stop,
  );

type Item =
  | { readonly _tag: 'Line'; readonly line: string; readonly from: From }
  | { readonly _tag: 'End'; readonly code: number }
  | { readonly _tag: 'Error'; readonly message: string };

const codeOf = (code: number | null, signal: NodeJS.Signals | null) =>
  code ?? (signal === null ? 1 : 128);

export const lines = <R = never>(
  command: string,
  args: ReadonlyArray<string>,
  line: (text: string, from: From) => Effect.Effect<void, never, R> = () =>
    Effect.void,
): Effect.Effect<Ended, EdgeFailed, R> =>
  Effect.scoped(
    Effect.gen(function* () {
      const items = yield* Queue.unbounded<Item>();
      const child = yield* started(command, args, 'ignore');
      const offer = (item: Item) => Queue.offerUnsafe(items, item);
      const out = lineSplitter((text) =>
        offer({ _tag: 'Line', line: text, from: 'out' }),
      );
      const err = lineSplitter((text) =>
        offer({ _tag: 'Line', line: text, from: 'err' }),
      );
      child.stdout?.on('data', out.chunk);
      child.stderr?.on('data', err.chunk);
      child.on('error', (error) =>
        offer({
          _tag: 'Error',
          message: `${command} could not start: ${error.message}`,
        }),
      );
      child.on('close', (code, signal) => {
        out.end();
        err.end();
        offer({ _tag: 'End', code: codeOf(code, signal) });
      });
      const kept = tailKeeper();
      for (;;) {
        const item = yield* Queue.take(items);
        if (item._tag === 'Error')
          return yield* new EdgeFailed({ message: item.message });
        if (item._tag === 'End') return { code: item.code, tail: kept.tail };
        if (item.from === 'err') kept.keep(item.line);
        yield* line(item.line, item.from);
      }
    }),
  );

export const capture = (
  command: string,
  args: ReadonlyArray<string>,
): Effect.Effect<Ended & { readonly out: string }, EdgeFailed> =>
  Effect.scoped(
    Effect.gen(function* () {
      const child = yield* started(command, args, 'ignore');
      const chunks: Array<Buffer> = [];
      const kept = tailKeeper();
      const err = lineSplitter(kept.keep);
      child.stdout?.on('data', (chunk: Buffer) => chunks.push(chunk));
      child.stderr?.on('data', err.chunk);
      const code = yield* Effect.callback<number, EdgeFailed>((resume) => {
        child.once('error', (error) =>
          resume(
            Effect.fail(
              new EdgeFailed({
                message: `${command} could not start: ${error.message}`,
              }),
            ),
          ),
        );
        child.once('close', (code, signal) => {
          err.end();
          resume(Effect.succeed(codeOf(code, signal)));
        });
      });
      return {
        code,
        tail: kept.tail,
        out: Buffer.concat(chunks).toString('utf8'),
      };
    }),
  );

const endOf = (child: ChildProcess, name: string) =>
  Effect.callback<number, EdgeFailed>((resume) => {
    if (exited(child)) return resume(Effect.succeed(child.exitCode ?? 128));
    child.once('error', (error) =>
      resume(
        Effect.fail(
          new EdgeFailed({
            message: `${name} could not start: ${error.message}`,
          }),
        ),
      ),
    );
    child.once('close', (code) => resume(Effect.succeed(code ?? 128)));
  });

export const pipe = (
  from: readonly [string, ReadonlyArray<string>],
  to: readonly [string, ReadonlyArray<string>],
  change: (chunk: Buffer) => Buffer,
): Effect.Effect<{ readonly from: Ended; readonly to: Ended }, EdgeFailed> =>
  Effect.scoped(
    Effect.gen(function* () {
      const source = yield* started(from[0], from[1], 'ignore');
      const sink = yield* started(to[0], to[1], 'pipe');
      const tails = [source, sink].map((child) => {
        const kept = tailKeeper();
        child.stderr?.on('data', lineSplitter(kept.keep).chunk);
        return kept.tail;
      });
      sink.stdout?.resume();
      const flow = Effect.tryPromise({
        try: () =>
          pipeline(
            source.stdout!,
            new Transform({
              transform(chunk: Buffer, _encoding, done) {
                done(null, change(chunk));
              },
            }),
            sink.stdin!,
          ),
        catch: (cause) =>
          new EdgeFailed({
            message: `${from[0]} into ${to[0]} broke: ${EdgeFailed.whyOf(cause)}`,
          }),
      });
      const [, sourceCode, sinkCode] = yield* Effect.all(
        [Effect.ignore(flow), endOf(source, from[0]), endOf(sink, to[0])],
        { concurrency: 'unbounded' },
      );
      return {
        from: { code: sourceCode, tail: tails[0]! },
        to: { code: sinkCode, tail: tails[1]! },
      };
    }),
  );

export const ProgramsReal = Layer.succeed(
  Programs,
  Programs.of({
    lines,
    capture,
    has: (command, args) =>
      capture(command, args).pipe(
        Effect.map((ended) => ended.code === 0),
        Effect.orElseSucceed(() => false),
      ),
    pipe,
  }),
);
