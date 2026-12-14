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
      COOKIE_DOMAIN: isLocal
        ? '.kishore.computer'
        : yield* Config.String('COOKIE_DOMAIN'),
      BETTER_AUTH_API_KEY: isLocal
        ? ''
        : yield* Config.Redacted('BETTER_AUTH_API_KEY'),
      AUTH_SECRET: authSecret,
      GOOGLE_CLIENT_ID: yield* Config.String('GOOGLE_CLIENT_ID'),
      GOOGLE_CLIENT_SECRET: yield* Config.Redacted('GOOGLE_CLIENT_SECRET'),
    },
  };
});

const main = './src/worker.ts';

const workerPaths = ['/api/*', '/pages/api/*', '/.well-known/*'];

export const AuthWorker = Effect.gen(function* () {
  const stage = yield* Stage;
  return stage === 'local'
    ? yield* Cloudflare.Website.Vite(
        'Worker',
        Effect.map(Effect.orDie(settings), (props) => ({
          ...props,
          main,
          assets: {
            notFoundHandling: 'single-page-application' as const,
            runWorkerFirst: workerPaths,
          },
        })),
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
    state: Layer.unwrap(
      AlchemyContext.use(({ dev }) =>
        Effect.succeed(dev ? localState() : Cloudflare.state()),
      ),
    ),
  },
  AuthWorker,
);
