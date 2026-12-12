import { Effect, Stream } from 'effect';
import { Host } from '@kestack/connect-plugin/ui';
import type { WorkersOf } from '@kestack/kabuki/types';
import { type BotsShape, waitingOf } from './shared/index.ts';

const keyOf = ({
  computer,
  id,
}: {
  readonly computer: string;
  readonly id: string;
}) => `${computer}/${id}`;

export const workers: WorkersOf<typeof BotsShape> = {
  hearing: {
    run: (self) =>
      Effect.flatMap(Host, (host) =>
        Stream.runForEach(host.links, ({ id, url }) =>
          self.send({ _tag: 'LinkShared', id, url }),
        ),
      ),
  },
  asking: {
    each: (data) => waitingOf(data).map(keyOf),
    run: (self, key) =>
      Effect.gen(function* () {
        const host = yield* Host;
        const approval = waitingOf(yield* self.get).find(
          (each) => keyOf(each) === key,
        );
        if (approval === undefined) return;
        const about = approval.about === null ? '' : ` “${approval.about}”`;
        yield* host.notify({
          title: `${approval.botName} needs you`,
          body: `${approval.action}${about} in ${approval.app}?`,
        });
      }),
  },
};
