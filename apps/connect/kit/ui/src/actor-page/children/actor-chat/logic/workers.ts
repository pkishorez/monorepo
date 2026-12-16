import { Cause, Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Here } from '../../../../services/here/contract/index.js';
import { Host } from '../../../../services/host/contract/index.js';
import { ChatLog, type Transport } from '../../../../shared/index.js';
import {
  cardKeysOf,
  cardWantedOf,
  type ChatShape,
  endsOf,
  saidOf,
} from './shared/index.js';

export type Loaders = ReadonlyMap<
  string,
  (
    input: never,
    at: { readonly computer: string },
  ) => Effect.Effect<unknown, unknown, Transport>
>;

const CLOSES_AFTER = 1_000;

const HEARD_WITHIN = '5 seconds';

const whyOf = (cause: unknown) =>
  cause instanceof Error
    ? cause.message
    : typeof cause === 'object' && cause !== null && 'why' in cause
      ? String(cause.why)
      : String(cause);

export const workersOf = (loaders: Loaders): WorkersOf<typeof ChatShape> => ({
  link: {
    run: (self) =>
      Effect.gen(function* () {
        const here = yield* Here;
        yield* self.send({ _tag: 'SettingsOffered' });
        const asked = yield* here.chatAsked;
        if (asked !== null) yield* self.send({ _tag: 'LinkAsked', ...asked });
      }),
  },
  lists: {
    each: (self) =>
      self.model.open ? [`${self.model.asked}/${endsOf(self)}`] : [],
    run: (self) =>
      Effect.gen(function* () {
        const { agent } = yield* Host;
        yield* Effect.all(
          [
            agent.choices.pipe(
              Effect.flatMap((choices) =>
                self.send({ _tag: 'ChoicesKnown', choices }),
              ),
              Effect.catch(({ why }) =>
                Effect.andThen(
                  self.send({ _tag: 'ChoicesKnown', choices: [] }),
                  self.send({ _tag: 'Refused', why }),
                ),
              ),
            ),
            agent.chats.pipe(
              Effect.flatMap((chats) =>
                self.send({ _tag: 'ChatsKnown', chats }),
              ),
              Effect.ignore,
            ),
          ],
          { concurrency: 'unbounded', discard: true },
        );
      }),
  },
  cards: {
    each: (self) => cardKeysOf(self, (action) => loaders.has(action)),
    run: (self, key) => {
      const { approval, action, input, computer } = cardWantedOf(key);
      const load = loaders.get(action);
      if (load === undefined) return Effect.void;
      return load(input as never, { computer }).pipe(
        Effect.flatMap((data) =>
          self.send({ _tag: 'CardLoaded', approval, data }),
        ),
        Effect.catchCause((cause) =>
          self.send({
            _tag: 'CardFailed',
            approval,
            why: whyOf(Cause.squash(cause)),
          }),
        ),
      );
    },
  },
});

export const closingWorkers: WorkersOf<typeof ChatShape, 'Closing'> = {
  closing: {
    run: (self) =>
      Effect.andThen(
        Effect.sleep(CLOSES_AFTER),
        self.send({ _tag: 'ClosingEnded' }),
      ),
  },
};

export const sendingWorkers: WorkersOf<typeof ChatShape, 'Sending'> = {
  hearing: {
    run: (self) =>
      Effect.gen(function* () {
        const { model, state } = yield* self.get;
        const { current } = model;
        if (current === null) return;
        yield* Effect.raceFirst(
          self.until((now) => saidOf(now) > state.said),
          Effect.forever(
            Effect.andThen(
              Effect.sleep(HEARD_WITHIN),
              ChatLog.effect.refresh(current).pipe(Effect.ignore),
            ),
          ),
        );
        yield* self.send({ _tag: 'Heard' });
      }),
  },
};
