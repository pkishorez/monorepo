import { Effect, Stream } from 'effect';
import { View } from '@kestack/kabuki/react';
import { Here } from '../../../services/here/contract/index.js';
import { Host } from '../../../services/host/contract/index.js';
import { Account } from '../../../shared/index.js';
import { AboutShape, init, keptOf, updates, workers } from './logic/index.js';
import { Body } from './view/index.js';

export const About = AboutShape.build({
  init,
  on: updates,
  workers,
  data: {
    loaded: {
      read: ({ set }) =>
        Effect.flatMap(Here, ({ loaded }) => Stream.runForEach(loaded, set)),
    },
    kept: {
      read: ({ set }) =>
        Effect.gen(function* () {
          const { usage } = yield* Here;
          const account = yield* Account;
          yield* usage.pipe(
            Effect.map((found) => keptOf(found, account)),
            Effect.catchCause(() =>
              Effect.succeed({ _tag: 'Unmeasured' as const }),
            ),
            Effect.flatMap(set),
          );
        }),
    },
    installed: {
      read: ({ set }) =>
        Effect.flatMap(Host, ({ installed }) =>
          Stream.runForEach(installed, set),
        ),
    },
  },
});

export const AboutView = View.make(About, (self) => <Body {...self} />);
