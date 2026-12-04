import { Effect, Schedule, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import type { Harness } from '@kestack/connect-plugin-code/api';
import { Tails } from '../../../capabilities/tails/contract/index.ts';
import { codeAt, plainly } from '../../../logic/shared/index.ts';
import {
  isFollowing,
  isListingCards,
  isOpening,
  keptOf,
  pagingOf,
  type SessionShape,
  skillsToListOf,
} from './shared/index.ts';

const AGAIN = Schedule.spaced('2 seconds');

export const workers: WorkersOf<typeof SessionShape> = {
  open: {
    while: isOpening,
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const tails = yield* Tails;
        const page = yield* tails.open({
          key: model.key,
          session: model.session,
        });
        yield* self.send({ _tag: 'Opened', page });
      }).pipe(
        Effect.catch((error) =>
          self.send({ _tag: 'Unopened', why: error.why }),
        ),
      ),
  },
  live: {
    while: isFollowing,
    run: (self) =>
      Effect.gen(function* () {
        const tails = yield* Tails;
        const { model } = yield* self.get;
        const at = { key: model.key, session: model.session };
        const code = yield* codeAt(model.key);
        yield* Stream.runForEach(
          code.LiveMessages({
            session: model.session,
            after: model.window?.newest ?? null,
          }),
          ({ messages, newest }) =>
            Effect.gen(function* () {
              yield* self.send({ _tag: 'Arrived', messages, newest });
              const now = yield* self.get;
              if (now.model.window !== null)
                yield* tails.keep(at, keptOf(now.model.window));
            }),
        );
      }).pipe(Effect.scoped, Effect.retry(AGAIN), Effect.ignore),
  },
  questions: {
    while: isFollowing,
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const code = yield* codeAt(model.key);
        yield* Stream.runForEach(
          code.Questions({ session: model.session }),
          (requests) => self.send({ _tag: 'Asked', requests }),
        );
      }).pipe(Effect.scoped, Effect.retry(AGAIN), Effect.ignore),
  },
  cards: {
    while: isListingCards,
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const code = yield* codeAt(model.key);
        const first = yield* Stream.runHead(code.Harnesses());
        return first._tag === 'Some' ? first.value : [];
      }).pipe(
        Effect.scoped,
        Effect.orElseSucceed(() => []),
        Effect.flatMap((cards) => self.send({ _tag: 'CardsListed', cards })),
      ),
  },
  skills: {
    each: skillsToListOf,
    run: (self, wanted) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const [project = '', harness] = wanted.split('/');
        const code = yield* codeAt(model.key);
        return yield* code.Skills({ project, harness: harness as Harness });
      }).pipe(
        Effect.scoped,
        Effect.orElseSucceed(() => []),
        Effect.flatMap((skills) => self.send({ _tag: 'SkillsListed', skills })),
      ),
  },
  older: {
    while: pagingOf,
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const code = yield* codeAt(model.key);
        const page = yield* code.Messages({
          session: model.session,
          before: model.window?.older ?? null,
        });
        yield* self.send({ _tag: 'OlderLoaded', page });
      }).pipe(
        Effect.scoped,
        Effect.catch((error) =>
          self.send({ _tag: 'OlderFailed', why: plainly(error).message }),
        ),
      ),
  },
  whole: {
    each: ({ model }) => model.reading,
    run: (self, id) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const code = yield* codeAt(model.key);
        return yield* code.WholeMessage({ session: model.session, id });
      }).pipe(
        Effect.scoped,
        Effect.orElseSucceed(() => null),
        Effect.flatMap((message) =>
          self.send({ _tag: 'WholeLoaded', id, message }),
        ),
      ),
  },
};
