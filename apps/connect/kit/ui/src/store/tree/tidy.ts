import { Effect, Stream } from 'effect';
import { ReplicaStorage } from '@kestack/replica-toolkit';
import {
  Account,
  type AnyCollection,
  ChatRows,
  ComputerGroup,
  sessionHere,
} from '../../shared/index.js';
import type { Device } from './tree.js';

const dropUnlisted = (collections: ReadonlyArray<AnyCollection>) =>
  Effect.gen(function* () {
    const listed = new Set([encodeURIComponent((yield* ChatRows).name)]);
    for (const collection of collections)
      listed.add(encodeURIComponent((yield* collection).name));
    const storage = yield* ReplicaStorage;
    for (const path of yield* storage.list('computer'))
      if (!listed.has(path.slice(path.lastIndexOf('/') + 1)))
        yield* storage.remove(path);
  });

export const selfPrune = (
  device: Device,
  collections: ReadonlyArray<AnyCollection>,
) =>
  Effect.flatMap(Account, (account) =>
    Stream.runForEach(sessionHere, ({ computers }) => {
      const keep = computers.map(({ id }) => id);
      return ComputerGroup.effect
        .keep(keep)
        .pipe(
          Effect.andThen(dropUnlisted(collections)),
          Effect.andThen(device.keepComputers(account, keep)),
          Effect.ignore,
        );
    }),
  );
