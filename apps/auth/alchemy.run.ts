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

const ZONES: Record<string, string> = {
  local: 'kishore.computer',
  staging: 'kestack.dev',
  prod: 'kishore.app',
};

const compatibility = { date: '2025-07-04', flags: ['nodejs_compat'] };

const settings = Effect.gen(function* () {
  const stage = yield* Stage;
  const isLocal = stage === 'local';
  const zone = ZONES[stage];
  if (zone === undefined) {
    return yield* Effect.die(
      new Error('Auth supports only the local, staging and prod stages'),
    );
  }
  if (!isLocal && process.env['CI'] !== 'true') {
    return yield* Effect.die(
      new Error('Staging and production auth must be deployed through CI'),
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

  const db = yield* d1Database('authv2').pipe(RemovalPolicy.protect(!isLocal));

  const authSecret = yield* makeRandom('AuthSecret').pipe(
    RemovalPolicy.protect(!isLocal),
  );

  const domain = `auth.${zone}`;

  return {
    ...(isLocal ? { dev: { port: authPort } } : { domain }),
    workersDev: false,
    compatibility,
    env: {
      DB: db,
      AUTH_URL: `https://${domain}`,
      COOKIE_DOMAIN: `.${zone}`,
      CONNECT_API: `https://connect.${zone}/mcp`,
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

const FakeAuthWorker = Cloudflare.Worker(
  'Worker',
  Effect.gen(function* () {
    const { dev } = yield* AlchemyContext;
    if (!dev) {
      return yield* Effect.die(
        new Error('Auth with the fake Google runs only on this machine'),
      );
    }
    const url = yield* Config.URL('PORTLESS_URL');
    const domain = url.hostname.slice(url.hostname.indexOf('.'));
    yield* Effect.logInfo(
      `To sign in as Ada, open ${url.origin}/api/auth/fake/sign-in?as=ada and add &return_to=<page> to land on a page`,
    );
    return {
      main: './src/worker.fake.ts',
      build: {
        input: {
          resolve: {
            conditionNames: [
              '@kestack/source',
              'workerd',
              'worker',
              'module',
              'browser',
              'development',
            ],
          },
        },
      },
      dev: { port: yield* Config.Number('PORT') },
      workersDev: false,
      compatibility,
      env: {
        DB: yield* d1Database('authv2'),
        AUTH_SECRET: yield* makeRandom('AuthSecret'),
        AUTH_URL: url.origin,
        COOKIE_DOMAIN: domain,
        CONNECT_API: `https://cloud-server.connect${domain}/mcp`,
      },
    };
  }),
);

export type FakeWorkerEnv = Cloudflare.InferEnv<typeof FakeAuthWorker>;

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
  Effect.gen(function* () {
    return (yield* Stage) === 'fake'
      ? yield* FakeAuthWorker
      : yield* AuthWorker;
  }),
);
