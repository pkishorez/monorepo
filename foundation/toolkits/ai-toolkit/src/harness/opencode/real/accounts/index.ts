import type { OpenCode as Sdk } from '@opencode/sdk/effect';
import { Deferred, Effect, Option, Ref } from 'effect';
import {
  OpenCodeError,
  type Client,
  type OpenCodeAccounts,
} from '../../contract/index.js';
import { asksLimits, goLimits } from './limits.ts';
import type { Token } from './limits.ts';
import { saidIn } from './token.ts';
import {
  codeIn,
  integrationsOf,
  isIn,
  isOffered,
  wayOf,
  WAYS,
} from './ways.ts';

type Plugin = NonNullable<Sdk.CreateOptions['plugins']>[number];

type PluginContext = Parameters<Plugin['effect']>[0];

const LOADS_WITHIN = '20 seconds';

const LOOK_AGAIN = '100 millis';

const ASK_AGAIN = '1 second';

const NO_LIMITS = Effect.succeed(null);

const messageOf = (cause: unknown): string => {
  const { message } = Object(cause) as { readonly message?: unknown };
  return typeof message === 'string' && message !== ''
    ? message
    : String(cause);
};

const failed = (cause: unknown) =>
  cause instanceof OpenCodeError
    ? cause
    : new OpenCodeError({ message: messageOf(cause), cause });

export const makeAccounts = (
  client: Effect.Effect<Client, OpenCodeError>,
  directory: string,
): OpenCodeAccounts => {
  const location = { directory };
  const inside = Ref.makeUnsafe(Option.none<PluginContext>());
  const entered = Effect.runSync(
    Effect.cached(
      Effect.gen(function* () {
        const isIn = yield* Deferred.make<void>();
        const made = yield* client;
        yield* made
          .plugin({
            id: 'kestack.accounts',
            effect: (context) =>
              Effect.andThen(
                Ref.set(inside, Option.some(context)),
                Effect.asVoid(Deferred.succeed(isIn, undefined)),
              ),
          })
          .pipe(Effect.mapError(failed));
        yield* made.integration
          .list({ location })
          .pipe(Effect.mapError(failed));
        yield* Deferred.await(isIn);
      }),
    ),
  );

  const list = Effect.flatMap(client, (made) =>
    made.integration.list({ location }),
  ).pipe(
    Effect.map(({ data }) => data),
    Effect.mapError(failed),
  );

  let isLoaded = false;

  const load = Effect.gen(function* () {
    let known = -1;
    while (true) {
      const all = yield* list;
      if (all.length === known && WAYS.every((way) => isIn(all, way))) return;
      known = all.length;
      yield* Effect.sleep(LOOK_AGAIN);
    }
  }).pipe(
    Effect.timeoutOrElse({
      duration: LOADS_WITHIN,
      orElse: () =>
        Effect.fail(
          new OpenCodeError({ message: 'OpenCode took too long to start.' }),
        ),
    }),
    Effect.tap(() =>
      Effect.sync(() => {
        isLoaded = true;
      }),
    ),
  );

  const loaded = Effect.suspend(() => (isLoaded ? Effect.void : load));

  const listed = Effect.andThen(loaded, list);

  const connectionOf = (provider: string) =>
    Effect.map(listed, (all) =>
      integrationsOf(provider)
        .flatMap((id) => all.find((one) => one.id === id) ?? [])
        .flatMap((integration) =>
          integration.connections.flatMap((connection) =>
            connection.type === 'credential'
              ? [{ integration, connection }]
              : [],
          ),
        )
        .at(0),
    );

  const credentialOf = (provider: string) =>
    Effect.gen(function* () {
      const found = yield* connectionOf(provider);
      if (found === undefined) return undefined;
      yield* entered;
      const context = Option.getOrUndefined(yield* Ref.get(inside));
      const value = yield* (
        context?.integration.connection.resolve({
          type: 'credential',
          id: found.connection.id,
          label: found.connection.label,
          method: found.connection.method,
        }) ?? Effect.succeed(undefined)
      ).pipe(Effect.mapError(failed));
      return value === undefined ? undefined : { ...found, value };
    });

  const forgetOthers = (provider: string, keep: string | null) =>
    Effect.gen(function* () {
      const made = yield* client;
      const all = yield* listed;
      const ids = integrationsOf(provider).flatMap((id) =>
        (all.find((one) => one.id === id)?.connections ?? []).flatMap(
          (connection) =>
            connection.type === 'credential' && connection.id !== keep
              ? [connection.id]
              : [],
        ),
      );
      yield* Effect.forEach(ids, (credentialID) =>
        made.credential.remove({ credentialID }),
      );
    }).pipe(Effect.mapError(failed));

  const keepNewest = (provider: string) =>
    Effect.flatMap(connectionOf(provider), (found) =>
      forgetOthers(provider, found?.connection.id ?? null),
    );

  return {
    providers: Effect.map(listed, (all) =>
      all.flatMap(({ id, name, methods }) => {
        const signsIn = wayOf(id) !== undefined;
        const takesKey = methods.some(
          (method) =>
            method.type === 'key' &&
            (method.form ?? []).every(
              (field) => !('required' in field && field.required === true),
            ),
        );
        return isOffered(id) && (signsIn || takesKey)
          ? [{ id, name, signsIn, takesKey }]
          : [];
      }),
    ),
    signedIn: (provider) =>
      Effect.map(credentialOf(provider), (found) => {
        if (found === undefined) return null;
        const { value, connection, integration } = found;
        const said = value.type === 'oauth' ? saidIn(value.access) : null;
        const { email, plan } = said ?? { email: null, plan: null };
        const label = connection.label.startsWith(integration.name)
          ? null
          : connection.label;
        return { email: email ?? label, plan };
      }),
    models: (provider) =>
      Effect.gen(function* () {
        yield* loaded;
        const integrations = integrationsOf(provider);
        const made = yield* client;
        const providers = yield* made.provider.list({ location });
        const mine = new Set(
          providers.data.flatMap(({ id, integrationID }) =>
            integrations.includes(integrationID ?? id) ? [id] : [],
          ),
        );
        const { data } = yield* made.model.list({ location });
        return data.flatMap(({ providerID, id, name, enabled, variants }) =>
          enabled && mine.has(providerID)
            ? [
                {
                  id: `${providerID}/${id}`,
                  name,
                  variants: variants.map((variant) => variant.id),
                },
              ]
            : [],
        );
      }).pipe(Effect.mapError(failed)),
    signIn: (provider) =>
      Effect.gen(function* () {
        const way = wayOf(provider);
        if (way === undefined)
          return yield* new OpenCodeError({ message: 'This one takes a key.' });
        const { integration, method, answer } = way;
        yield* loaded;
        const { oauth } = (yield* client).integration;
        const attempt = yield* Effect.acquireRelease(
          oauth.connect({
            integrationID: integration,
            methodID: method,
            location,
            ...(answer === undefined ? {} : { answer }),
          } as Parameters<typeof oauth.connect>[0]),
          ({ data: { attemptID } }) =>
            Effect.ignore(
              oauth.cancel({
                integrationID: integration,
                attemptID,
                location,
              } as Parameters<typeof oauth.cancel>[0]),
            ),
        );
        const { attemptID, url, instructions, mode } = attempt.data;
        const at = {
          integrationID: integration,
          attemptID,
          location,
        } as Parameters<typeof oauth.status>[0];
        const ended = Effect.gen(function* () {
          while (true) {
            const { data } = yield* oauth
              .status(at)
              .pipe(Effect.mapError(failed));
            if (data.status === 'complete') break;
            if (data.status === 'failed')
              return yield* new OpenCodeError({ message: data.message });
            if (data.status === 'expired')
              return yield* new OpenCodeError({
                message: 'It took too long. Try again.',
              });
            yield* Effect.sleep(ASK_AGAIN);
          }
          yield* keepNewest(provider).pipe(Effect.mapError(failed));
        });
        return {
          link: url,
          code: mode === 'code' ? null : codeIn(instructions),
          wantsCode: mode === 'code',
          giveCode: (code: string) =>
            Effect.ignore(
              oauth.complete({ ...at, code } as Parameters<
                typeof oauth.complete
              >[0]),
            ),
          ended,
        };
      }).pipe(Effect.mapError(failed)),
    useKey: (provider, key) =>
      Effect.gen(function* () {
        yield* loaded;
        const { connect } = (yield* client).integration;
        yield* connect.key({
          integrationID: provider,
          key,
          location,
        } as Parameters<typeof connect.key>[0]);
        yield* keepNewest(provider);
      }).pipe(Effect.mapError(failed)),
    signOut: (provider) => forgetOthers(provider, null),
    limits: (provider) => {
      if (integrationsOf(provider).includes('opencode'))
        return Effect.flatMap(client, (made) =>
          made.usage.limits({ location }),
        ).pipe(
          Effect.map(({ data }) => goLimits(data)),
          Effect.mapError(failed),
        );
      const asked = asksLimits(provider);
      if (asked === undefined) return NO_LIMITS;
      return Effect.flatMap(credentialOf(provider), (found) => {
        if (found?.value.type !== 'oauth') return NO_LIMITS;
        const { access, metadata } = found.value;
        const accountID = metadata?.['accountID'];
        const token: Token = {
          access,
          accountID: typeof accountID === 'string' ? accountID : undefined,
        };
        return asked(token).pipe(Effect.mapError(failed));
      });
    },
  };
};
