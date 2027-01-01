import { createInterface } from 'node:readline';
import { Deferred, Effect } from 'effect';
import { spawnKept } from '../../../../shared/index.js';
import { TunnelFailed } from '../../../contract/index.js';

const LONGEST_OPENING = '1 minute';
const KEPT_LINES = 20;
const NOT_FOUND = 127;

const ADDRESS = /https:\/\/[-a-z0-9]+\.trycloudflare\.com/;
const CONNECTED = /Registered tunnel connection/;
const FAILING = /\bERR\b|fail|error|refused|denied|status \d{3}/i;
const MISSING =
  'A tunnel needs cloudflared, which is not on this computer. Install it with: brew install cloudflared';

const failed = (message: string) => new TunnelFailed({ message });

export const openCloudflared = (local: string) =>
  Effect.gen(function* () {
    const address = yield* Deferred.make<string, TunnelFailed>();
    const connected = yield* Deferred.make<void, TunnelFailed>();
    const ended = yield* Deferred.make<string>();
    yield* Effect.acquireRelease(
      Effect.sync(() => {
        const { kept, end: stop } = spawnKept(
          `exec cloudflared tunnel --no-autoupdate --protocol http2 --url ${local}`,
          { output: ['ignore', 'pipe'] },
        );
        const lines: Array<string> = [];
        createInterface({ input: kept.stderr! }).on('line', (line) => {
          lines.push(line);
          if (lines.length > KEPT_LINES) lines.shift();
          const found = ADDRESS.exec(line)?.[0];
          if (found !== undefined)
            Deferred.doneUnsafe(address, Effect.succeed(found));
          if (CONNECTED.test(line)) Deferred.doneUnsafe(connected, Effect.void);
        });
        const end = (why: string) => {
          Deferred.doneUnsafe(address, failed(why));
          Deferred.doneUnsafe(connected, failed(why));
          Deferred.doneUnsafe(ended, Effect.succeed(why));
        };
        kept.on('error', ({ message }) => end(message));
        kept.on('exit', (code) =>
          end(
            code === NOT_FOUND
              ? MISSING
              : (lines.findLast((line) => FAILING.test(line)) ??
                  'cloudflared stopped.'),
          ),
        );
        return stop;
      }),
      (stop) => Effect.sync(stop),
    );
    const opened = yield* Deferred.await(address).pipe(
      Effect.tap(() => Deferred.await(connected)),
      Effect.timeoutOrElse({
        duration: LONGEST_OPENING,
        orElse: () => failed('The tunnel did not connect within a minute.'),
      }),
    );
    return { address: opened, ended: Deferred.await(ended) };
  });
