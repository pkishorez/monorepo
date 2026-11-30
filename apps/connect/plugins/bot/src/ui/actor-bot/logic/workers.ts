import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { instancesOf } from '@kestack/connect/plugin';
import { BotPlugin } from '@kestack/connect-plugin-bot/api';
import { onlineChanges, type BotShape } from './shared/index.ts';

export const workers: WorkersOf<typeof BotShape> = {
  instances: {
    run: (self) =>
      Effect.flatMap(instancesOf(BotPlugin), (lists) =>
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
