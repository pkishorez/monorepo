import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { instancesOf } from '@kestack/connect/plugin';
import { BotPlugin } from '@kestack/connect-plugin-bot/api';
import { type BotShape, instanceKeyOf } from './shared/index.ts';

export const workers: WorkersOf<typeof BotShape> = {
  computers: {
    run: (self) =>
      Effect.flatMap(instancesOf(BotPlugin), (instances) =>
        Stream.runForEach(instances, (now) =>
          self.send({
            _tag: 'ComputersChanged',
            computers: now.map((instance) => ({
              id: instanceKeyOf(instance),
              name:
                instance.name === 'default'
                  ? instance.computerName
                  : `${instance.computerName} · ${instance.name}`,
              status: instance.status,
              reachable: instance.reachable,
            })),
          }),
        ),
      ),
  },
};
