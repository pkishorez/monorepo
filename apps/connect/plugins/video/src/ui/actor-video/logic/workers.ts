import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { instancesOf } from '@kestack/connect/plugin';
import { VideoPlugin } from '@kestack/connect-plugin-video/api';
import { onlineChanges, type VideoShape } from './shared/index.ts';

export const workers: WorkersOf<typeof VideoShape> = {
  instances: {
    run: (self) =>
      Effect.flatMap(instancesOf(VideoPlugin), (lists) =>
        Stream.runForEach(lists, ({ instances, origins, savedAt, live }) =>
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
            origins,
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
