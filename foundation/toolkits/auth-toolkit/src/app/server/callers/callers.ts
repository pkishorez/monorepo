import { Effect } from 'effect';

import { isWords, LONGEST_WORDS } from '../../../shared/index.js';
import { Forbidden, permissionList } from '../../guard/index.js';
import type { Callers, Guard, Resolve } from '../contract/index.js';
import { websiteList } from './websites.js';

const refuse = (reason: string) =>
  Effect.andThen(
    Effect.logInfo('Caller refused').pipe(Effect.annotateLogs({ reason })),
    Effect.fail(new Forbidden({ reason })),
  );

const onlyKnown = (
  { websites, apps }: Callers,
  resolve: Resolve,
  websitesSendTokens: boolean,
): Resolve => {
  const isListed = websiteList(websites);

  const fromKnownWebsite = ({ headers }: Request) => {
    const origin = headers.get('origin');
    return (
      (origin !== null && isListed(origin)) ||
      (websites !== 'none' && headers.get('sec-fetch-site') === 'same-origin')
    );
  };

  return (request) =>
    Effect.gen(function* () {
      const byCookie = !request.headers.has('authorization');
      if (
        byCookie &&
        request.headers.has('cookie') &&
        !fromKnownWebsite(request)
      ) {
        const origin = request.headers.get('origin');
        return yield* refuse(
          origin === null
            ? 'A signed-in call has to come from a page of a website this API lists'
            : `The website ${origin} may not call this API`,
        );
      }

      const resolved = yield* resolve(request);
      if (resolved === null || resolved.principal.kind === 'token') {
        return resolved;
      }

      const { app } = resolved.principal;
      if ((byCookie || websitesSendTokens) && app === null) return resolved;
      if (apps === 'none' || apps.length === 0)
        return yield* refuse('No app may call this API');
      if (app !== null && !apps.includes(app)) {
        return yield* refuse(`The app ${app} may not call this API`);
      }
      return resolved;
    });
};

export const guardOf = (
  guard: Guard,
  { websitesSendTokens = false }: { websitesSendTokens?: boolean } = {},
): Guard => {
  if (!isWords(guard.name)) {
    throw new Error(
      `Guard: give a \`name\` a person can read, at most ${LONGEST_WORDS} characters.`,
    );
  }
  if (!URL.canParse(guard.address)) {
    throw new Error(
      `Guard: "${guard.address}" is not a web address. Give this API's own, such as https://todos.example.com.`,
    );
  }
  return {
    ...guard,
    resolve: onlyKnown(guard.callers, guard.resolve, websitesSendTokens),
  };
};

export const sharedNames = ({ callers }: Guard): ReadonlySet<string> =>
  new Set(permissionList(callers.thirdParties).map(({ name }) => name));
