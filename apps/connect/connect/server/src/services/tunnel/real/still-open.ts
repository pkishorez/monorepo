import { Effect } from 'effect';
import { HttpClient } from 'effect/http';

const EVERY = '1 minute';
const PATIENCE = '10 seconds';
const MISSES = 3;

const CLOUDFLARE = 'https://www.cloudflare.com/cdn-cgi/trace';
const NO_SUCH_TUNNEL = 530;

const askStatus = (url: string) =>
  HttpClient.head(url).pipe(
    Effect.map(({ status }) => status),
    Effect.timeout(PATIENCE),
    Effect.catch(() => Effect.succeed(null)),
  );

const isOnline = Effect.map(askStatus(CLOUDFLARE), (status) => status !== null);

export const waitUntilDead = (address: string) =>
  Effect.gen(function* () {
    let hasAnswered = false;
    let misses = 0;
    while (misses < MISSES) {
      yield* Effect.sleep(EVERY);
      const status = yield* askStatus(address);
      hasAnswered ||= status !== null;
      const isMissing = status === null || status === NO_SUCH_TUNNEL;
      misses = isMissing && hasAnswered && (yield* isOnline) ? misses + 1 : 0;
    }
    return `${address} stopped answering, though Cloudflare still does`;
  });
