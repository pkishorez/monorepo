import { Effect, Option, Redacted } from 'effect';
import { DynamoDB } from '../../db/dynamodb/index.js';

export const awsDatabase = Effect.gen(function* () {
  const { AWSEnvironment } = yield* Effect.promise(
    () => import('@alchemy.run/aws'),
  );
  const found = yield* Effect.serviceOption(AWSEnvironment);
  if (Option.isNone(found))
    return yield* Effect.die(
      new Error(
        "std-toolkit: DynamoDB.setup needs Alchemy's AWS providers. Provide AWS.providers() to std-toolkit's providers().",
      ),
    );
  const environment = yield* found.value;
  return DynamoDB.database({
    region: environment.region,
    ...(environment.endpoint === undefined
      ? {}
      : { endpoint: environment.endpoint }),
    credentials: () =>
      Effect.runPromise(
        environment.credentials.pipe(
          Effect.map((credentials) => ({
            accessKeyId: Redacted.value(credentials.accessKeyId),
            secretAccessKey: Redacted.value(credentials.secretAccessKey),
            ...(credentials.sessionToken === undefined
              ? {}
              : { sessionToken: Redacted.value(credentials.sessionToken) }),
          })),
        ),
      ),
  });
});
