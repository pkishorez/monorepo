import { Data, Duration, Effect, Schedule, Schema } from 'effect';
import {
  type AuthWorkerApi,
  AuthWorkerRejected,
  AuthWorkerUnavailable,
  DeviceLoginFailed,
  type SourceAccount,
} from '../accounts/index.js';

class Pending extends Data.TaggedError('Pending') {}

export const ANSWER_TIMEOUT = Duration.seconds(5);

const Code = Schema.Struct({
  device_code: Schema.String,
  user_code: Schema.String,
  interval: Schema.Number,
});
type Code = typeof Code.Type;

const Token = Schema.Struct({
  access_token: Schema.optionalKey(Schema.String),
  error: Schema.optionalKey(Schema.String),
});

const Redeemed = Schema.Struct({ token: Schema.String });

const Session = Schema.NullOr(
  Schema.Struct({
    user: Schema.Struct({
      id: Schema.String,
      email: Schema.String,
      name: Schema.String,
      image: Schema.optionalKey(Schema.NullOr(Schema.String)),
    }),
  }),
);

export const verificationUrl = (
  url: string,
  code: string,
  account?: string,
): string => {
  const page = new URL('/device', url);
  page.searchParams.set('code', code);
  if (account) page.searchParams.set('account', account);
  return page.toString();
};

export const deviceLogin = (
  worker: AuthWorkerApi,
  app: string,
  url: string,
) => {
  const requestCode = worker.post('/device/code', { client_id: app }, Code);

  const awaitToken = (code: Code) =>
    worker
      .post(
        '/device/token',
        {
          grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
          device_code: code.device_code,
          client_id: app,
        },
        Token,
        { accept: [400] },
      )
      .pipe(
        Effect.flatMap(
          ({
            access_token,
            error,
          }): Effect.Effect<
            string,
            | Pending
            | DeviceLoginFailed
            | AuthWorkerRejected
            | AuthWorkerUnavailable
          > => {
            if (access_token) return Effect.succeed(access_token);
            switch (error) {
              case 'authorization_pending':
              case 'slow_down':
                return Effect.fail(new Pending());
              case 'access_denied':
                return Effect.fail(new DeviceLoginFailed({ reason: 'denied' }));
              case 'expired_token':
                return Effect.fail(
                  new DeviceLoginFailed({ reason: 'expired' }),
                );
              default:
                return Effect.fail(
                  error
                    ? new AuthWorkerRejected({
                        url,
                        status: 400,
                        reason: error,
                      })
                    : new AuthWorkerUnavailable({ url, kind: 'unreadable' }),
                );
            }
          },
        ),
        Effect.retry({
          while: (error) => error._tag === 'Pending',
          schedule: Schedule.spaced(Duration.seconds(code.interval)),
        }),
        Effect.catchTag('Pending', () =>
          Effect.fail(new DeviceLoginFailed({ reason: 'expired' })),
        ),
      );

  const redeem = (code: string, verifier: string, name: string) =>
    worker
      .post('/native/redeem', { code, verifier, as: 'device', name }, Redeemed)
      .pipe(Effect.map(({ token }) => token));

  const whoIs = (token: string) =>
    worker.get('/get-session', Session, { bearer: token }).pipe(
      Effect.map((session): SourceAccount | null =>
        session
          ? {
              id: session.user.id,
              email: session.user.email,
              name: session.user.name,
              image: session.user.image ?? null,
            }
          : null,
      ),
    );

  const revoke = (token: string) =>
    Effect.ignore(
      worker
        .post('/sign-out', {}, Schema.Unknown, { bearer: token })
        .pipe(Effect.timeout(ANSWER_TIMEOUT)),
    );

  return { requestCode, awaitToken, redeem, whoIs, revoke };
};
