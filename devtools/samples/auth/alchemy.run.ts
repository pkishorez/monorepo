import * as Cloudflare from '@alchemy.run/cloudflare';
import { Stack } from 'alchemy';
import { makeRandom } from 'alchemy/Random';
import { Effect } from 'effect';
import { d1Database } from '@kestack/auth-toolkit/worker/alchemy';
import { backend } from '@kestack/web-platform/app/alchemy';
import { address } from '../shared/address.ts';
import { localStack, onlyHere } from '../shared/local-stack.ts';
import { localWorker } from '../shared/local-worker.ts';

const AuthWorker = Cloudflare.Worker(
  'Worker',
  Effect.gen(function* () {
    const { url, domain, sample } = yield* address;
    yield* Effect.logInfo(
      `To sign in as Ada, open ${url}/api/auth/fake/sign-in?as=ada and add &return_to=<page> to land on a page`,
    );
    return {
      ...localWorker,
      ...backend({ dev: true }),
      main: './worker.ts',
      env: {
        DB: yield* d1Database('samples-auth'),
        AUTH_SECRET: yield* makeRandom('AuthSecret'),
        AUTH_URL: url,
        COOKIE_DOMAIN: domain,
        TODOS_API: sample('todos'),
        NOTES_API: `${sample('notes')}/mcp`,
      },
    };
  }),
);

export type AuthEnv = Cloudflare.InferEnv<typeof AuthWorker>;

export default Stack(
  'SamplesAuth',
  localStack,
  Effect.andThen(onlyHere, AuthWorker),
);
