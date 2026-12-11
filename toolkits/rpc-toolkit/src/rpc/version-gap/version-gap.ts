import { Data, Effect, Stream } from 'effect';
import {
  RpcClient,
  type Rpc,
  type RpcClientError,
  type RpcGroup,
} from 'effect/rpc';
import { findOutdatedVersion } from '@kestack/std-toolkit/eschema';
import { OnOutdated } from '@kestack/std-toolkit/replica';

/** A call failed because the `older` side is older than the other. */
export class VersionGap
  extends /*#__PURE__*/ Data.TaggedError('VersionGap')<{
    readonly older: 'client' | 'server';
  }>
{
  override get message() {
    return this.older === 'server'
      ? 'The server is older: it lacks this call, or cannot read it'
      : 'This client is older than the answer it was sent';
  }
}

const saidByAnOlderServer =
  /^Unknown request tag: |Unknown schema version: v\d+/;

const olderSideOf = (defect: unknown): VersionGap | null =>
  typeof defect === 'string' && saidByAnOlderServer.test(defect)
    ? new VersionGap({ older: 'server' })
    : findOutdatedVersion(defect) !== undefined
      ? new VersionGap({ older: 'client' })
      : null;

const outdated = /*#__PURE__*/ Effect.flatMap(
  Effect.service(OnOutdated),
  (tell) => tell,
);

const gapOrDie = (defect: unknown) => {
  const gap = olderSideOf(defect);
  return gap === null
    ? Effect.die(defect)
    : gap.older === 'client'
      ? Effect.andThen(outdated, Effect.fail(gap))
      : Effect.fail(gap);
};

const withGaps = (client: object): object =>
  Object.fromEntries(
    Object.entries(client).map(([tag, call]) => [
      tag,
      (...args: ReadonlyArray<unknown>) => {
        const made: unknown = (
          call as (...args: ReadonlyArray<unknown>) => unknown
        )(...args);
        return Stream.isStream(made)
          ? Stream.catchDefect(made, (defect) =>
              Stream.fromEffect(gapOrDie(defect)),
            )
          : Effect.isEffect(made)
            ? Effect.catchDefect(made, gapOrDie)
            : made;
      },
    ]),
  );

/** `RpcClient.make(group)`, whose every call fails with `VersionGap` where it would die of one. */
export const versionedClient = <Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
) =>
  Effect.map(
    RpcClient.make(group),
    (client) =>
      withGaps(client) as RpcClient.RpcClient<
        Rpcs,
        RpcClientError.RpcClientError | VersionGap
      >,
  );
