import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { instancesOf } from '@kestack/connect/plugin';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
import type { TodosShape } from './shared/index.ts';

export const workers: WorkersOf<typeof TodosShape> = {
  instances: {
    run: (self) =>
      Effect.flatMap(instancesOf(TodosPlugin), (instances) =>
        Stream.runForEach(instances, (now) =>
          self.send({
            _tag: 'InstancesChanged',
            instances: now.map(
              ({ computer, computerName, name, status, reachable }) => ({
                id: `${computer}/${name}`,
                computer,
                name,
                label:
                  name === 'default'
                    ? computerName
                    : `${computerName} · ${name}`,
                status,
                reachable,
              }),
            ),
          }),
        ),
      ),
  },
};
