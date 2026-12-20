import { Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { DevtoolsServer } from '../../../../../services/devtools-server/contract/index.js';
import type { ReviewShape } from './shape.js';

export const reload = (self: SelfOf<typeof ReviewShape, 'Reloading'>) =>
  Effect.gen(function* () {
    const server = yield* DevtoolsServer;
    const { props } = yield* self.get;
    yield* server.fetch(props.project);
    yield* self.send({ _tag: 'Reloaded' });
  }).pipe(
    Effect.catch(({ message }) => self.send({ _tag: 'ReloadFailed', message })),
    Effect.catchDefect((defect) =>
      self.send({
        _tag: 'ReloadFailed',
        message: `DevTools broke while reloading.\n${String(defect)}`,
      }),
    ),
  );
