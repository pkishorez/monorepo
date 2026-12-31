import { Resolver } from 'node:dns/promises';
import { Duration, Effect } from 'effect';

const AGAIN = Duration.seconds(1);
const LONGEST = Duration.minutes(2);

const ZONE = 'trycloudflare.com';
const NOT_THERE = ['ENOTFOUND', 'ENODATA'];

export type NameAnswer = 'known' | 'not yet' | 'no answer';

const isNotThere = (cause: unknown) =>
  cause instanceof Error &&
  'code' in cause &&
  NOT_THERE.includes(String(cause.code));

const ownerOfNames = async () => {
  const resolver = new Resolver({ timeout: 2_000, tries: 2 });
  const [owner] = await resolver.resolveNs(ZONE);
  resolver.setServers(await resolver.resolve4(owner!));
  return resolver;
};

export const askOwner = Effect.map(
  Effect.tryPromise(ownerOfNames),
  (resolver) => (name: string) =>
    Effect.promise((): Promise<NameAnswer> =>
      resolver.resolve4(name).then(
        () => 'known',
        (cause: unknown) => (isNotThere(cause) ? 'not yet' : 'no answer'),
      ),
    ),
).pipe(
  Effect.orElseSucceed(
    () => (_name: string) => Effect.succeed<NameAnswer>('no answer'),
  ),
);

export const waitUntilKnown = (
  address: string,
  ask: (name: string) => Effect.Effect<NameAnswer>,
) =>
  ask(new URL(address).hostname).pipe(
    Effect.delay(AGAIN),
    Effect.repeat({ while: (answer) => answer === 'not yet' }),
    Effect.timeoutOption(LONGEST),
    Effect.asVoid,
  );
