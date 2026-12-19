import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { Deferred, Duration, Effect } from 'effect';

const TO_OPEN = Duration.seconds(60);
const KEPT_LINES = 20;

const ADDRESS = /https:\/\/[-a-z0-9]+\.trycloudflare\.com/;
const CONNECTED = /Registered tunnel connection/;
const FAILING = /\bERR\b|fail|error|refused|denied|status \d{3}/i;

const whyExited = (code: number | null, lines: ReadonlyArray<string>) => {
  const exited = `cloudflared stopped (${code ?? 'by a signal'})`;
  const line = [...lines].reverse().find((each) => FAILING.test(each));
  return line === undefined ? exited : `${exited}: ${line}`;
};

export const quickTunnel = (binary: string, local: string) =>
  Effect.gen(function* () {
    const address = yield* Deferred.make<string, Error>();
    const connected = yield* Deferred.make<void, Error>();
    const closed = yield* Deferred.make<string>();
    yield* Effect.acquireRelease(
      Effect.sync(() => {
        const child = spawn(
          binary,
          ['tunnel', '--no-autoupdate', '--protocol', 'http2', '--url', local],
          { stdio: ['ignore', 'ignore', 'pipe'] },
        );
        const lines: Array<string> = [];
        createInterface({ input: child.stderr }).on('line', (line) => {
          lines.push(line);
          if (lines.length > KEPT_LINES) lines.shift();
          const found = ADDRESS.exec(line)?.[0];
          if (found !== undefined)
            Deferred.doneUnsafe(address, Effect.succeed(found));
          if (CONNECTED.test(line)) Deferred.doneUnsafe(connected, Effect.void);
        });
        const end = (why: string) => {
          const failed = Effect.fail(new Error(why));
          Deferred.doneUnsafe(address, failed);
          Deferred.doneUnsafe(connected, failed);
          Deferred.doneUnsafe(closed, Effect.succeed(why));
        };
        child.on('error', ({ message }) => end(message));
        child.on('exit', (code) => end(whyExited(code, lines)));
        return child;
      }),
      (child) => Effect.sync(() => child.kill('SIGTERM')),
    );
    const opened = yield* Deferred.await(address).pipe(
      Effect.tap(() => Deferred.await(connected)),
      Effect.timeoutOrElse({
        duration: TO_OPEN,
        orElse: () =>
          Effect.fail(
            new Error(
              'cloudflared did not connect within a minute; is outbound TCP port 7844 open?',
            ),
          ),
      }),
    );
    return { address: opened, closed: Deferred.await(closed) };
  });
