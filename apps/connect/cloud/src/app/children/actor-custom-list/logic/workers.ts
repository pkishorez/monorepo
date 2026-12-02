import { Effect, Layer, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import type { WorkersOf } from '@kestack/kabuki/types';
import { ComputerApi } from '@kestack/connect/computer';
import { LIST_EVERY } from '../../../logic/shared/index.ts';
import { Reach } from '../../../../services/reach/contract/index.ts';
import {
  type CustomListShape,
  targetKey,
  targetOfKey,
  targetsOf,
} from './shared/index.ts';

export const workers: WorkersOf<typeof CustomListShape> = {
  computer: {
    each: (data) => targetsOf(data).map(targetKey),
    run: (self, key) =>
      Effect.gen(function* () {
        const target = targetOfKey(yield* self.get, key);
        if (target === null) return;
        const reach = yield* Reach;
        const protocol = yield* Layer.build(reach.computer(target));
        const computer = yield* RpcClient.make(ComputerApi).pipe(
          Effect.provideContext(protocol),
        );
        yield* Stream.runForEach(computer.Customs(), (customs) =>
          self.send({ _tag: 'Listed', computer: target.id, customs }),
        );
      }).pipe(
        Effect.scoped,
        Effect.ignore,
        Effect.catchDefect(() => Effect.void),
        Effect.andThen(Effect.sleep(LIST_EVERY)),
        Effect.forever,
      ),
  },
};
