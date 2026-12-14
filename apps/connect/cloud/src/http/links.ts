import { Effect, Option, Schema } from 'effect';
import {
  encodedPath,
  LinkAsked,
  type LinkGiven,
} from '@kestack/connect-plugin-contract/shared';
import { pluginFilePath } from '@kestack/connect-cloud-contract/forward';
import type { Signer } from '../services/index.js';
import {
  isTheHub,
  notAllowed,
  NO_STORE,
  principalOf,
  problem,
  reads,
  signedOut,
  signInUnavailable,
  type WhoIs,
} from './answers.js';
import type { Forward } from './forward.js';

const decodeAsked = Schema.decodeUnknownOption(
  Schema.fromJsonString(LinkAsked),
);

export const linksOver = (options: {
  readonly whoIs: WhoIs;
  readonly signer: Signer;
  readonly forward: Forward;
}) => {
  const { signer, forward } = options;

  const given = (request: Request, user: string, plugin: string) =>
    Effect.gen(function* () {
      const text = yield* Effect.promise(() => request.text().catch(() => ''));
      const asked = decodeAsked(text);
      if (Option.isNone(asked))
        return problem(400, 'BadLink', 'Ask for one file on one Computer.');
      const { computer, path } = asked.value;
      if ((yield* forward.placeOf(user, plugin, computer)) === null)
        return problem(
          404,
          'PluginNotOn',
          `${plugin} is not on a Computer ${computer} of yours.`,
        );
      const { token, until } = yield* Effect.promise(() =>
        signer.link({ user, plugin, computer, path }),
      );
      const link: LinkGiven = {
        url: `${new URL(request.url).origin}${pluginFilePath(plugin, token)}`,
        until,
      };
      return Response.json(link, { headers: NO_STORE });
    });

  const give = async (request: Request, plugin: string) => {
    if (request.method !== 'POST') return notAllowed('POST');
    const origin = request.headers.get('origin');
    if (origin === null || !isTheHub(origin, request))
      return problem(403, 'NotTheHub', 'Only the Hub may ask for a link.');
    const principal = await principalOf(request, options.whoIs);
    if (principal === undefined) return signInUnavailable();
    if (principal === null) return signedOut();
    return Effect.runPromise(given(request, principal.user.id, plugin));
  };

  const file = async (request: Request, plugin: string, token: string) => {
    if (!reads(request.method)) return notAllowed('GET, HEAD');
    const claimed = signer.claimed(token);
    if (claimed === null || claimed.plugin !== plugin)
      return problem(403, 'BadLink', 'This link is not for this Plugin.');
    const link = await signer.verified(token);
    if (link === null)
      return problem(
        403,
        'BadLink',
        'This link has ended or was not signed by Connect.',
      );
    const url = new URL(request.url);
    const plain = new Request(`${url.origin}${url.pathname}`, {
      method: request.method,
      headers: request.headers,
    });
    return Effect.runPromise(
      forward.toComputer(plain, {
        user: link.user,
        plugin,
        computer: link.computer,
        rest: `/files/${encodedPath(link.path)}`,
      }),
    );
  };

  return { give, file };
};
