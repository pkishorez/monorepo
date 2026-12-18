import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { DevtoolsServer } from '../../../../services/devtools-server/contract/index.js';
import type { FakeAppShape } from './shared/index.js';

export const rebuildingWorkers: WorkersOf<typeof FakeAppShape, 'Rebuilding'> = {
  build: {
    run: (self) =>
      Effect.gen(function* () {
        const server = yield* DevtoolsServer;
        const { state } = yield* self.get;
        yield* Stream.runForEach(
          server.startFakeApp(state.folder, { again: true }),
          (event) =>
            self.send(
              event._tag === 'Output'
                ? { _tag: 'Progressed', line: event.line }
                : { _tag: 'Rebuilt' },
            ),
        );
      }).pipe(
        Effect.catch(({ message }) => self.send({ _tag: 'Refused', message })),
        Effect.catchDefect((defect) =>
          self.send({
            _tag: 'Refused',
            message: `DevTools broke while building it.\n${String(defect)}`,
          }),
        ),
      ),
  },
};
