import { type Cause, Clock, Effect, Queue, Stream } from 'effect';
import type { OperationsOf } from '@kestack/kabuki/types';
import { nextUlid } from '@kestack/std-toolkit/core';
import {
  type GitFailed,
  HARNESS_NAMES,
  HarnessFailed,
  NotForkable,
  QuestionNotAsked,
  type Session,
  type StartStep,
  type SwitchNotConfirmed,
  type WhereBlocked,
} from '../../../../contract/index.ts';
import { forkPoint, records, sessions } from '../../../db/index.ts';
import { Disk } from '../../../services/disk/contract/index.ts';
import {
  Harnesses,
  type Point,
} from '../../../services/harnesses/contract/index.ts';
import type { Answer, Prompt, CodeShape } from '../shared/index.ts';
import {
  type Asked,
  type Asking,
  answered,
  collected,
  told,
} from './asking.ts';
import { enabled } from './harnesses.ts';
import { projectOf, whereOf } from './projects.ts';
import {
  attachmentsOf,
  cleanTitle,
  firstLine,
  promptOf,
  titlePrompt,
} from './prompts.ts';
import { sessionOf } from './sessions.ts';
import type { Prepared } from './where.ts';

type StartFailed =
  | WhereBlocked
  | SwitchNotConfirmed
  | GitFailed
  | HarnessFailed;

type Begun = Extract<Answer, { _tag: 'Begun' }>;

type Settled = Begun | Extract<Answer, { _tag: 'Joined' }>;

const isSettled = (answer: Answer): answer is Settled =>
  answer._tag !== 'Pending';

const isStarted = (answer: Answer): answer is Begun =>
  answer._tag === 'Begun' && (answer.native !== null || answer.failed !== null);

const isFinished = (answer: Answer): answer is Begun =>
  answer._tag === 'Begun' && answer.finished;

const changed = (self: Asking) => told(self, { _tag: 'SessionsChanged' });

const prompted = (self: Asking, session: Session, prompt: Prompt) =>
  Effect.gen(function* () {
    const ask = yield* nextUlid;
    yield* self.send({
      _tag: 'Prompted',
      ask,
      session: session.id,
      harness: session.harness,
      prompt,
    });
    return ask;
  });

const notForkable = (session: Session) =>
  new NotForkable({
    session: session.id,
    why: `${HARNESS_NAMES[session.harness]} cannot fork, so it has no Fork or Aside.`,
  });

const pointOf = (session: Session) =>
  Effect.gen(function* () {
    if (session.native !== null)
      return { native: session.native, at: null } satisfies Point;
    if (session.forkedFrom !== null)
      return yield* forkPoint(session, session.forkedFrom.record);
    return yield* new NotForkable({
      session: session.id,
      why: 'Send a first message before asking aside.',
    });
  });

const forget = (self: Asking, id: string) =>
  Effect.gen(function* () {
    const disk = yield* Disk;
    yield* records.removeAll(id);
    yield* sessions.remove(id).pipe(changed(self));
    yield* disk
      .remove(yield* attachmentsOf(disk, id))
      .pipe(
        Effect.catch((error) =>
          Effect.logWarning('could not remove attachments', error.detail),
        ),
      );
  });

const titled = (
  self: Asking,
  session: Session,
  prepared: Prepared,
  text: string,
) =>
  Effect.gen(function* () {
    const written = yield* (yield* Harnesses)
      .ask(session.harness, session.folder, titlePrompt(text))
      .pipe(
        Effect.map(cleanTitle),
        Effect.orElseSucceed(() => ''),
      );
    const branch =
      prepared.unnamed && prepared.branch !== null
        ? yield* (yield* whereOf(self))
            .nameBranch(
              session.folder,
              prepared.branch,
              written || session.title,
            )
            .pipe(Effect.orElseSucceed(() => prepared.branch))
        : prepared.branch;
    if (written === '' && branch === prepared.branch) return;
    if ((yield* sessions.get(session.id)) === null) return;
    yield* sessions
      .update(session.id, {
        ...(written === '' ? {} : { title: written }),
        ...(branch === prepared.branch ? {} : { branch }),
      })
      .pipe(changed(self));
  });

const starting = (
  self: Asking,
  input: Asked<'startSession'>,
  prepared: Prepared,
  report: (step: StartStep) => Effect.Effect<void>,
) =>
  Effect.gen(function* () {
    const prompt = yield* promptOf(
      yield* Disk,
      input.id,
      input.text,
      input.attachments,
    );
    const now = yield* Clock.currentTimeMillis;
    const session: Session = {
      id: input.id,
      project: input.project,
      folder: prepared.folder,
      branch: prepared.branch,
      harness: input.harness,
      native: null,
      ...input.settings,
      title: firstLine(input.text),
      state: 'running',
      needsYou: false,
      forkedFrom: null,
      settledAt: null,
      createdAt: now,
      activeAt: now,
    };
    yield* sessions.insert(session).pipe(changed(self));
    const step = 'startingHarness' as const;
    yield* report({ _tag: 'Step', step, state: 'running' });
    const ask = yield* prompted(self, session, prompt);
    const begun = yield* answered(self, ask, isStarted).pipe(
      Effect.tap((started) =>
        started.failed === null
          ? Effect.void
          : Effect.gen(function* () {
              yield* answered(self, ask, isFinished);
              yield* forget(self, session.id);
              return yield* new HarnessFailed({
                harness: input.harness,
                why: started.failed!,
              });
            }),
      ),
      Effect.ensuring(collected(self, ask)),
    );
    yield* report({ _tag: 'Step', step, state: 'done' });
    yield* Effect.forkDetach(titled(self, session, prepared, input.text));
    const entity = yield* sessions.get(session.id);
    if (entity === null)
      return yield* Effect.die(new Error(`${session.id} went at start`));
    return { session: entity, prompt: begun.record };
  });

export const runningOperations = {
  startSession: (self, input) =>
    Stream.unwrap(
      Effect.gen(function* () {
        if ((yield* sessions.get(input.id)) !== null)
          return yield* Effect.die(new Error(`${input.id} already exists`));
        yield* enabled(self, input.harness);
        const project = yield* projectOf(input.project);
        const where = yield* whereOf(self);
        const steps = yield* Queue.unbounded<
          StartStep,
          StartFailed | Cause.Done
        >();
        const report = (step: StartStep) =>
          Effect.asVoid(Queue.offer(steps, step));
        yield* where
          .start(
            {
              project,
              where: input.where,
              session: input.id,
              confirmed: input.confirmed ?? false,
            },
            report,
            (prepared) => starting(self, input, prepared, report),
          )
          .pipe(
            Effect.matchCauseEffect({
              onSuccess: ({ session, prompt }) =>
                Effect.andThen(
                  report({ _tag: 'Started', session, prompt }),
                  Queue.end(steps),
                ),
              onFailure: (cause) => Queue.failCause(steps, cause),
            }),
            Effect.forkDetach,
          );
        return Stream.fromQueue(steps);
      }),
    ),
  send: (self, { session: id, text, attachments, settings }) =>
    Effect.gen(function* () {
      const before = (yield* sessionOf(id)).value;
      yield* enabled(self, before.harness);
      const patch = {
        ...settings,
        ...(before.settledAt === null ? {} : { settledAt: null }),
      };
      const session =
        Object.keys(patch).length === 0
          ? before
          : (yield* sessions.update(id, patch).pipe(changed(self))).value;
      if (settings !== undefined && session.native !== null)
        yield* (yield* Harnesses).drivers[session.harness].apply(
          session.native,
          session,
        );
      const prompt = yield* promptOf(yield* Disk, id, text, attachments);
      const ask = yield* prompted(self, session, prompt);
      const answer = yield* answered(self, ask, isSettled).pipe(
        Effect.ensuring(collected(self, ask)),
      );
      return answer._tag === 'Begun' ? answer.record : null;
    }),
  stop: (self, { session }) =>
    Effect.andThen(
      sessionOf(session),
      self.send({ _tag: 'StopAsked', session }),
    ).pipe(Effect.asVoid),
  questions: (self, { session }) =>
    Stream.unwrap(
      Effect.as(
        sessionOf(session),
        self.changes.pipe(
          Stream.map(({ model }) => model.turns[session]?.asked ?? []),
          Stream.changesWith(
            (one, other) =>
              one.length === other.length &&
              one.every((id, at) => other[at] === id),
          ),
        ),
      ),
    ),
  answer: (_, { session: id, request, reply }) =>
    Effect.gen(function* () {
      const session = (yield* sessionOf(id)).value;
      const notAsked = new QuestionNotAsked({ session: id, request });
      if (session.native === null) return yield* notAsked;
      const answered = yield* (yield* Harnesses).drivers[
        session.harness
      ].answer(session.native, request, reply);
      if (answered === 'notAsked') return yield* notAsked;
      if (answered !== 'answered')
        return yield* new HarnessFailed({
          harness: session.harness,
          why: answered.why,
        });
    }),
  aside: (self, { session: id, text }) =>
    Effect.gen(function* () {
      const session = (yield* sessionOf(id)).value;
      const ask = (yield* Harnesses).drivers[session.harness].aside;
      if (ask === null) return yield* notForkable(session);
      const asked = yield* Effect.result(
        ask(yield* pointOf(session), session.folder, text, session),
      );
      yield* records
        .append(id, 'code', {
          type: 'aside',
          question: text,
          ...(asked._tag === 'Success'
            ? { answer: asked.success }
            : { answer: '', error: asked.failure }),
        })
        .pipe(told(self, { _tag: 'Wrote', session: id }));
      if (asked._tag === 'Failure')
        return yield* new HarnessFailed({
          harness: session.harness,
          why: asked.failure,
        });
    }),
  fork: (self, { session: id, id: fork, at }) =>
    Effect.gen(function* () {
      const session = (yield* sessionOf(id)).value;
      if ((yield* Harnesses).drivers[session.harness].fork === null)
        return yield* notForkable(session);
      yield* forkPoint(session, at);
      const now = yield* Clock.currentTimeMillis;
      return yield* sessions
        .insert({
          ...session,
          id: fork,
          native: null,
          state: 'idle',
          needsYou: false,
          forkedFrom: { session: id, record: at },
          settledAt: null,
          createdAt: now,
          activeAt: now,
        })
        .pipe(changed(self));
    }),
} satisfies OperationsOf<typeof CodeShape>;
