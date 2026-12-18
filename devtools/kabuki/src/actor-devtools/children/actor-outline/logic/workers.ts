import { Effect, Schedule, Stream } from 'effect';
import type { InstanceOf, WorkersOf } from '@kestack/kabuki/types';
import { KabukiSession } from '../../../../services/kabuki-session/contract/index.ts';
import type { OutlineShape } from './shared/index.ts';

const AGAIN = Schedule.spaced('2 seconds');

const watches = ({ model, props }: InstanceOf<typeof OutlineShape>) =>
  props.awake || model.marked !== null;

export const workers: WorkersOf<typeof OutlineShape> = {
  outline: {
    while: watches,
    run: (self) =>
      Effect.flatMap(KabukiSession, (session) =>
        Stream.runForEach(session.outline(), (root) =>
          self.send({ _tag: 'Heard', root }),
        ),
      ).pipe(Effect.retry(AGAIN), Effect.ignore),
  },
  actions: {
    each: ({ model, props }) =>
      props.awake && model.acting && model.at !== null ? [model.at] : [],
    run: (self, address) =>
      Effect.flatMap(KabukiSession, (session) =>
        Stream.runForEach(session.actions({ address }), (actions) =>
          self.send({ _tag: 'Listed', actions }),
        ),
      ).pipe(Effect.retry(AGAIN), Effect.ignore),
  },
  mark: {
    each: ({ model }) => (model.marked === null ? [] : [model.marked]),
    run: (_, address) =>
      Effect.flatMap(KabukiSession, (session) =>
        Stream.runDrain(session.mark({ address })),
      ).pipe(Effect.retry(AGAIN), Effect.ignore),
  },
};
