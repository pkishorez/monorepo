import { Effect, Layer, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import type { Device } from '../../../logic/shared/index.ts';
import { Account } from '../contract/index.ts';

export const accountLayer = (self: SelfOf<typeof Device>) =>
  Layer.succeed(
    Account,
    Account.of({
      state: Stream.concat(Stream.fromEffect(self.get), self.changes).pipe(
        Stream.map(({ model }) => model.account),
        Stream.changes,
      ),
      change: (asked) =>
        Effect.asVoid(self.send({ _tag: 'InstanceChanged', ...asked })),
    }),
  );
