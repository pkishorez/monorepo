import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import type { Harness } from '@kestack/connect-plugin-code/api';
import { codeAt, plainly } from '../../../logic/shared/index.ts';
import {
  isCardsLive,
  isReadingBranches,
  type ProjectShape,
  skillsToListOf,
  startingOf,
} from './shared/index.ts';

const refusedOf = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  '_tag' in error &&
  error._tag === 'SwitchNotConfirmed' &&
  'branch' in error &&
  'sessions' in error
    ? {
        branch: String(error.branch),
        sessions: (error.sessions as ReadonlyArray<string>).map(String),
      }
    : null;

export const workers: WorkersOf<typeof ProjectShape> = {
  cards: {
    while: isCardsLive,
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const code = yield* codeAt(model.key);
        yield* Stream.runForEach(code.Harnesses(), (cards) =>
          self.send({ _tag: 'CardsListed', cards }),
        );
      }).pipe(
        Effect.scoped,
        Effect.catch((error) =>
          self.send({ _tag: 'CardsUnlisted', why: plainly(error).message }),
        ),
      ),
  },
  branches: {
    while: isReadingBranches,
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const code = yield* codeAt(model.key);
        const branches = yield* code.Branches({ project: model.project });
        yield* self.send({ _tag: 'BranchesRead', branches });
      }).pipe(
        Effect.scoped,
        Effect.catch((error) =>
          self.send({ _tag: 'BranchesUnread', why: plainly(error).message }),
        ),
      ),
  },
  skills: {
    each: skillsToListOf,
    run: (self, harness) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const code = yield* codeAt(model.key);
        return yield* code.Skills({
          project: model.project,
          harness: harness as Harness,
        });
      }).pipe(
        Effect.scoped,
        Effect.orElseSucceed(() => []),
        Effect.flatMap((skills) =>
          self.send({
            _tag: 'SkillsListed',
            harness: harness as Harness,
            skills,
          }),
        ),
      ),
  },
  start: {
    each: startingOf,
    run: (self, id) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        if (model.sending?._tag !== 'Starting') return;
        const { start } = model.sending;
        const code = yield* codeAt(model.key);
        yield* Stream.runForEach(
          code.StartSession({ ...start, project: model.project }),
          (step) =>
            step._tag === 'Step'
              ? self.send({
                  _tag: 'StepReported',
                  id,
                  line: { step: step.step, state: step.state },
                })
              : self.send({ _tag: 'Started', id, prompt: step.prompt }),
        );
      }).pipe(
        Effect.scoped,
        Effect.catch((error) => {
          const refused = refusedOf(error);
          return refused === null
            ? self.send({
                _tag: 'StartFailed',
                id,
                why: plainly(error).message,
              })
            : self.send({ _tag: 'StartRefused', id, ...refused });
        }),
      ),
  },
};
