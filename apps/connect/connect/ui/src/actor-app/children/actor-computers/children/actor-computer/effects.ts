import { Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { ConnectServer } from '../../../../../services/connect-server/contract/index.ts';
import type { ComputerShape } from './shape.ts';

export const deleteData = (self: SelfOf<typeof ComputerShape>, id: string) =>
  Effect.gen(function* () {
    const { props } = yield* self.get;
    yield* (yield* ConnectServer).deleteData(
      { address: props.address, key: props.key },
      id,
    );
    return null;
  }).pipe(
    Effect.catch(({ message }) => Effect.succeed(message)),
    Effect.catchDefect((defect) => Effect.succeed(String(defect))),
    Effect.flatMap((why) =>
      self.send(
        why === null
          ? { _tag: 'DataDeleted', id }
          : { _tag: 'DataNotDeleted', id, why },
      ),
    ),
  );
