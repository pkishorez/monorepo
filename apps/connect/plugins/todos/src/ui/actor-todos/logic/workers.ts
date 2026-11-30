import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { instancesOf } from '@kestack/connect/plugin';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
import { onlineChanges, type TodosShape } from './shared/index.ts';

export const workers: WorkersOf<typeof TodosShape> = {
  instances: {
    run: (self) =>
      Effect.flatMap(instancesOf(TodosPlugin), (lists) =>
        Stream.runForEach(lists, ({ instances, savedAt, live }) =>
          self.send({
            _tag: 'InstancesHeard',
            instances: instances.map(
              ({ computer, computerName, name, status, reachable }) => ({
                computer,
                computerName,
                name,
                status,
                reachable,
              }),
            ),
            savedAt,
            live,
          }),
        ),
      ),
  },
  online: {
    run: (self) =>
      Stream.runForEach(onlineChanges, (online) =>
        self.send({ _tag: 'ConnectionChanged', online }),
      ),
  },
};
