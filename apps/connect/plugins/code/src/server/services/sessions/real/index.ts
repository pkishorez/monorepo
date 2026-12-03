import { Effect, Layer } from 'effect';
import { Harnesses } from '../../harnesses/contract/index.ts';
import { Projects } from '../../projects/contract/index.ts';
import { Store } from '../../store/contract/index.ts';
import { Sessions } from '../contract/index.ts';
import { openSessions } from './sessions.ts';

export const SessionsReal = Layer.effect(
  Sessions,
  Effect.gen(function* () {
    return Sessions.of(
      yield* openSessions(yield* Store, yield* Projects, yield* Harnesses),
    );
  }),
);
