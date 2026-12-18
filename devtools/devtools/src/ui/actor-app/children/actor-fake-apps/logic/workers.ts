import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { DevtoolsServer } from '../../../../services/devtools-server/contract/index.js';
import type { FakeAppsShape } from './shared/index.js';

export const workers: WorkersOf<typeof FakeAppsShape> = {
  build: {
    each: ({ state }) => (state._tag === 'Building' ? [state.folder] : []),
    run: (self, folder) =>
      Effect.flatMap(DevtoolsServer, (server) =>
        Stream.runForEach(server.startFakeApp(folder), (event) =>
          self.send(
            event._tag === 'Output'
              ? { _tag: 'Progressed', line: event.line }
              : { _tag: 'Started' },
          ),
        ),
      ).pipe(
        Effect.catch(({ message }) => self.send({ _tag: 'Refused', message })),
      ),
  },
};
