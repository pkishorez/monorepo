import {
  AlchemyContext,
  localState,
  RemovalPolicy,
  Stack,
  Stage,
} from 'alchemy';
import * as Cloudflare from '@alchemy.run/cloudflare';
import { makeRandom, RandomProvider } from 'alchemy/Random';
import { Config, Effect, Layer } from 'effect';
import { d1Database } from '@kestack/auth-toolkit/worker/alchemy';

/*
 * Moved from pkishorez/mine's packages/auth. The Stack `KishoreAuth`, the
 * Stage `prod` and the resource ids `Worker`, `authv2` and `AuthSecret` are
 * what Alchemy's state in Cloudflare knows them by: renaming one makes a new
 * one, and a new `authv2` or `AuthSecret` signs every User out.
 */

/** Every stage's Worker settings but how it is bundled. */
const settings = Effect.gen(function* () {
  const stage = yield* Stage;
  const isLocal = stage === 'local';
  if (!isLocal && stage !== 'prod') {
    return yield* Effect.die(
      new Error('Auth supports only local and prod stages'),
    );
  }
  if (!isLocal && process.env['CI'] !== 'true') {
    return yield* Effect.die(
      new Error('Production auth must be deployed through CI'),
    );
  }

  const authPort = Number(process.env['PORT']);
  if (
    isLocal &&
    (!Number.isInteger(authPort) || authPort < 1 || authPort > 65535)
  ) {
    throw new Error(
      'PORT must be assigned by portless. Start auth with `pnpm dev`.',
    );
  }

  // Retained so a future rename or destroy never deletes user data.
  const db = yield* d1Database('authv2').pipe(RemovalPolicy.retain(!isLocal));

  const authSecret = yield* makeRandom('AuthSecret');

  const domain = isLocal
    ? 'auth.kishore.computer'
    : yield* Config.String('AUTH_DOMAIN');

  return {
    ...(isLocal ? { dev: { port: authPort } } : { domain }),
    workersDev: false,
    compatibility: { date: '2025-07-04', flags: ['nodejs_compat'] },
    env: {
      DB: db,
      AUTH_URL: `https://${domain}`,
      // Every origin under this domain is trusted; no other origin is.
      COOKIE_DOMAIN: isLocal
        ? '.kishore.computer'
        : yield* Config.String('COOKIE_DOMAIN'),
      BETTER_AUTH_API_KEY: isLocal
        ? ''
        : yield* Config.Redacted('BETTER_AUTH_API_KEY'),
      AUTH_SECRET: authSecret,
      GOOGLE_CLIENT_ID: yield* Config.String('GOOGLE_CLIENT_ID'),
      GOOGLE_CLIENT_SECRET: yield* Config.Redacted('GOOGLE_CLIENT_SECRET'),
      ADMIT: yield* Config.Redacted('ADMIT'),
    },
  };
});

const main = './src/worker.ts';

/*
 * Under `alchemy dev` Vite runs the Worker and serves the pages from
 * auth-toolkit's source (vite.config.ts), so nothing is built first. A
 * deploy bundles the Worker with auth-toolkit's built `worker` door, which
 * carries the pages and their assets.
 */
export const AuthWorker = Effect.gen(function* () {
  const stage = yield* Stage;
  return stage === 'local'
    ? yield* Cloudflare.Website.Vite(
        'Worker',
        Effect.map(Effect.orDie(settings), (props) => ({ ...props, main })),
      )
    : yield* Cloudflare.Worker(
        'Worker',
        Effect.map(settings, (props) => ({ ...props, main })),
      );
});

export type WorkerEnv = Cloudflare.InferEnv<typeof AuthWorker>;

export default Stack(
  'KishoreAuth',
  {
    providers: Layer.merge(Cloudflare.providers(), RandomProvider()),
    // `alchemy dev` keeps its state in .alchemy on this machine, so it needs
    // no Cloudflare account; deploys keep theirs in Cloudflare.
    state: Layer.unwrap(
      AlchemyContext.use(({ dev }) =>
        Effect.succeed(dev ? localState() : Cloudflare.state()),
      ),
    ),
  },
  AuthWorker,
);
