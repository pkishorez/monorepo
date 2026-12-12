import { Context, Effect, Layer } from 'effect';
import { Page } from '@kestack/kabuki/routing';
import { Start } from '@kestack/kabuki/start/server';
import {
  pagesData,
  returnDestination,
  sameOriginPath,
  signedOAuthQuery,
  type PageData,
  type PagesEnv,
} from './api/index.ts';
import { router } from './router.ts';

class Pages extends Context.Service<Pages, PagesEnv>()(
  '@kestack/auth-toolkit/pages/Pages',
) {}

interface Failure {
  readonly code: string;
  readonly message: string;
}

const failureOf = (cause: unknown): Failure => {
  const { code, message } = (cause ?? {}) as Partial<Failure>;
  return {
    code: typeof code === 'string' ? code : 'failed',
    message: typeof message === 'string' ? message : String(cause),
  };
};

const read = <A>(run: (reads: PagesEnv['reads']) => Promise<A>) =>
  Effect.gen(function* () {
    const { reads } = yield* Pages;
    return yield* Effect.tryPromise({
      try: () => run(reads),
      catch: failureOf,
    });
  });

const must = <A>(run: (reads: PagesEnv['reads']) => Promise<A>) =>
  read(run).pipe(Effect.orDie);

const visit = (request: Request) =>
  Effect.gen(function* () {
    const env = yield* Pages;
    const { active, accounts } = yield* must((reads) =>
      reads.accounts(request),
    );
    return {
      ...pagesData(env),
      accounts: { active, list: [...accounts] },
    } satisfies PageData;
  });

const continuing = (search: string, returnTo: string | undefined) =>
  Effect.gen(function* () {
    if (signedOAuthQuery(search)) {
      const { client } = yield* read((reads) => reads.consentRequest(search));
      return client.name;
    }
    const back = sameOriginPath(returnTo);
    if (!back?.startsWith('/device')) return null;
    const params = new URL(back, 'http://x').searchParams;
    const code = params.get('code') ?? params.get('user_code');
    if (!code) return null;
    const { app } = yield* read((reads) => reads.deviceRequest(code));
    return app;
  }).pipe(Effect.orElseSucceed(() => null));

const loaders = router.loaders({
  Home: (_, request) =>
    Effect.gen(function* () {
      const page = yield* visit(request);
      if (page.accounts.active === null)
        return yield* Effect.fail(
          Page.redirect(router.Login({ return_to: '/' })),
        );
      const [signIns, grants] = yield* Effect.all(
        [
          must((reads) => reads.signIns(request)),
          must((reads) => reads.grants(request)),
        ],
        { concurrency: 2 },
      );
      return { ...page, signIns: [...signIns], grants: [...grants] };
    }),
  Login: (query, request) =>
    Effect.gen(function* () {
      const page = yield* visit(request);
      const staying =
        query.client_id !== undefined || query.add_account !== undefined;
      if (page.accounts.active !== null && !staying) {
        const back = new URL(
          returnDestination(query.return_to, page),
          page.origin,
        );
        return yield* Effect.fail(
          Page.redirect(back.href as `https://${string}`),
        );
      }
      return {
        ...page,
        continuing: yield* continuing(query.search ?? '', query.return_to),
      };
    }),
  Device: (query, request) =>
    Effect.gen(function* () {
      const page = yield* visit(request);
      const code = (query.code ?? query.user_code)?.trim();
      if (!code) return { ...page, lookup: null };
      const lookup = yield* read((reads) => reads.deviceRequest(code)).pipe(
        Effect.map((found) => ({ _tag: 'Found' as const, ...found })),
        Effect.catch((failure) =>
          Effect.succeed({ _tag: 'Failed' as const, ...failure }),
        ),
      );
      return { ...page, lookup };
    }),
  Consent: (query, request) =>
    Effect.gen(function* () {
      const page = yield* visit(request);
      const search = query.search ?? '';
      const consent = yield* read((reads) => reads.consentRequest(search)).pipe(
        Effect.map((found) => ({
          _tag: 'Found' as const,
          client: found.client,
          scopes: [...found.scopes],
          query: search,
        })),
        Effect.catch((failure) =>
          Effect.succeed({
            _tag: 'Invalid' as const,
            message: failure.message,
          }),
        ),
      );
      return { ...page, request: consent };
    }),
  Error: (_, request) => visit(request),
});

export default Start.server({
  visitor: Layer.effect(Pages, Start.env<PagesEnv>()),
}).loaders(loaders);
