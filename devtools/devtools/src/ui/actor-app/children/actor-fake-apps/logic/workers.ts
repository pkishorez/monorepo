import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { DevtoolsServer } from '../../../../services/devtools-server/contract/index.js';
import type { FakeAppsShape } from './shared/index.js';

export const buildingWorkers: WorkersOf<typeof FakeAppsShape, 'Building'> = {
  build: {
    run: (self) =>
      Effect.gen(function* () {
        const server = yield* DevtoolsServer;
        const { state } = yield* self.get;
        yield* Stream.runForEach(server.startFakeApp(state.folder), (event) =>
          self.send(
            event._tag === 'Output'
              ? { _tag: 'Progressed', line: event.line }
              : { _tag: 'Started' },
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
