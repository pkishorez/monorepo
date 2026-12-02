import type { Reply } from '@kestack/ai-toolkit/projection';
import { type Cause, Clock, Effect, Queue, Stream } from 'effect';
import { Disk, type Edges } from '../../../edges/index.ts';
import {
  type Attachment,
  type FolderNotFound,
  type GitFailed,
  type Harness,
  HARNESS_NAMES,
  HarnessFailed,
  HarnessNotEnabled,
  NotForkable,
  ProjectNotFound,
  QuestionNotAsked,
  type Session,
  SessionNotFound,
  type Settings,
  type StartStep,
  type SwitchNotConfirmed,
  type Where,
  type WhereBlocked,
} from '../../../plugin.ts';
import { askHarness, type Harnesses } from '../../harnesses/index.ts';
import type { Prepared, Projects } from '../../projects/index.ts';
import type { Store } from '../../store/index.ts';
import type { Drivers, Point } from '../drive/index.ts';
import { forkPoint } from '../read/index.ts';
import {
  attachmentsOf,
  cleanTitle,
  firstLine,
  promptOf,
  titlePrompt,
} from './prompts.ts';
import { sweep } from './sweep.ts';
import { openTurns } from './turns.ts';

export interface StartInput {
  readonly id: string;
  readonly project: string;
  readonly where: Where;
  readonly confirmed?: boolean;
  readonly harness: Harness;
  readonly settings: Settings;
  readonly text: string;
  readonly attachments: ReadonlyArray<Attachment>;
}

type StartFailed =
  | ProjectNotFound
  | FolderNotFound
  | WhereBlocked
  | SwitchNotConfirmed
  | GitFailed
  | HarnessFailed;

export interface SendInput {
  readonly session: string;
  readonly text: string;
  readonly attachments: ReadonlyArray<Attachment>;
  readonly settings?: Settings;
}

export interface Given {
  readonly store: Store;
  readonly projects: Projects;
  readonly harnesses: Harnesses;
  readonly drivers: Drivers;
}

export const openRun = ({ store, projects, harnesses, drivers }: Given) =>
  Effect.gen(function* () {
    const scope = yield* Effect.scope;
    const edges = yield* Effect.context<Edges>();
    const disk = yield* Disk;
    const turns = yield* openTurns(store, drivers);

    const found = (session: string) =>
      Effect.flatMap(store.sessions.get(session), (entity) =>
        entity === null
          ? Effect.fail(new SessionNotFound({ session }))
          : Effect.succeed(entity.value),
      );

    const enabled = (harness: Harness) =>
      Effect.flatMap(harnesses.isEnabled(harness), (on) =>
        on ? Effect.void : Effect.fail(new HarnessNotEnabled({ harness })),
      );

    const notForkable = (session: Session) =>
      new NotForkable({
        session: session.id,
        why: `${HARNESS_NAMES[session.harness]} cannot fork, so it has no Fork or Aside.`,
      });

    const title = (session: Session, prepared: Prepared, text: string) =>
      Effect.gen(function* () {
        const written = yield* askHarness(
          session.harness,
          session.folder,
          titlePrompt(text),
        ).pipe(
          Effect.map(cleanTitle),
          Effect.orElseSucceed(() => ''),
        );
        const branch =
          prepared.unnamed && prepared.branch !== null
            ? yield* projects
                .nameBranch(
                  session.folder,
                  prepared.branch,
                  written || session.title,
                )
                .pipe(Effect.orElseSucceed(() => prepared.branch))
            : prepared.branch;
        yield* store.sessions.update(session.id, {
          ...(written === '' ? {} : { title: written }),
          ...(branch === prepared.branch ? {} : { branch }),
        });
      }).pipe(Effect.provideContext(edges));

    const forget = (id: string) =>
      Effect.gen(function* () {
        yield* store.records.removeAll(id);
        yield* store.sessions.remove(id);
        yield* disk
          .remove(yield* attachmentsOf(disk, id))
          .pipe(
            Effect.catch((error) =>
              Effect.logWarning('could not remove attachments', error.detail),
            ),
          );
      });

    const starting = (
      input: StartInput,
      prepared: Prepared,
      report: (step: StartStep) => Effect.Effect<void>,
    ) =>
      Effect.gen(function* () {
        const prompt = yield* promptOf(
          disk,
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
        yield* store.sessions.insert(session);
        const step = 'startingHarness' as const;
        yield* report({ _tag: 'Step', step, state: 'running' });
        const begun = yield* turns.send(session, prompt);
        if (begun === null)
          return yield* Effect.die(new Error(`${session.id} was running`));
        const started = yield* Effect.result(begun.started);
        if (started._tag === 'Failure') {
          yield* begun.ended;
          yield* forget(session.id);
          return yield* new HarnessFailed({
            harness: input.harness,
            why: started.failure,
          });
        }
        yield* report({ _tag: 'Step', step, state: 'done' });
        yield* Effect.forkIn(title(session, prepared, input.text), scope);
        const entity = yield* store.sessions.get(session.id);
        if (entity === null)
          return yield* Effect.die(new Error(`${session.id} went at start`));
        return { session: entity, prompt: begun.prompt };
      });

    const point = (session: Session) =>
      Effect.gen(function* () {
        if (session.native !== null)
          return { native: session.native, at: null } satisfies Point;
        if (session.forkedFrom !== null)
          return yield* forkPoint(store, session, session.forkedFrom.record);
        return yield* new NotForkable({
          session: session.id,
          why: 'Send a first message before asking aside.',
        });
      });

    const send = ({ session: id, text, attachments, settings }: SendInput) =>
      Effect.gen(function* () {
        const before = yield* found(id);
        yield* enabled(before.harness);
        const patch = {
          ...settings,
          ...(before.settledAt === null ? {} : { settledAt: null }),
        };
        const session =
          Object.keys(patch).length === 0
            ? before
            : (yield* store.sessions.update(id, patch)).value;
        if (settings !== undefined && session.native !== null)
          yield* drivers[session.harness].apply(session.native, session);
        const begun = yield* turns.send(
          session,
          yield* promptOf(disk, id, text, attachments),
        );
        return begun === null ? null : begun.prompt;
      });

    yield* sweep({
      store,
      isEnabled: harnesses.isEnabled,
      send: turns.send,
    });

    return {
      start: (input: StartInput) =>
        Stream.unwrap(
          Effect.gen(function* () {
            if ((yield* store.sessions.get(input.id)) !== null)
              return yield* Effect.die(new Error(`${input.id} already exists`));
            yield* enabled(input.harness);
            const steps = yield* Queue.unbounded<
              StartStep,
              StartFailed | Cause.Done
            >();
            const report = (step: StartStep) =>
              Effect.asVoid(Queue.offer(steps, step));
            yield* projects
              .start(
                {
                  project: input.project,
                  where: input.where,
                  session: input.id,
                  confirmed: input.confirmed ?? false,
                },
                report,
                (prepared) => starting(input, prepared, report),
              )
              .pipe(
                Effect.matchCauseEffect({
                  onSuccess: ({ session, prompt: id }) =>
                    Effect.andThen(
                      report({ _tag: 'Started', session, prompt: id }),
                      Queue.end(steps),
                    ),
                  onFailure: (cause) => Queue.failCause(steps, cause),
                }),
                Effect.forkIn(scope),
              );
            return Stream.fromQueue(steps);
          }),
        ),
      send,
      stop: (id: string) => Effect.flatMap(found(id), turns.stop),
      questions: (id: string) =>
        Stream.unwrap(Effect.as(found(id), turns.questions(id))),
      answer: (id: string, request: string, reply: Reply) =>
        Effect.gen(function* () {
          const session = yield* found(id);
          const notAsked = new QuestionNotAsked({ session: id, request });
          if (session.native === null) return yield* notAsked;
          const answered = yield* drivers[session.harness].answer(
            session.native,
            request,
            reply,
          );
          if (answered === 'notAsked') return yield* notAsked;
          if (answered !== 'answered')
            return yield* new HarnessFailed({
              harness: session.harness,
              why: answered.why,
            });
        }),
      aside: (id: string, question: string) =>
        Effect.gen(function* () {
          const session = yield* found(id);
          const ask = drivers[session.harness].aside;
          if (ask === null) return yield* notForkable(session);
          const asked = yield* Effect.result(
            ask(yield* point(session), session.folder, question, session),
          );
          yield* store.records.append(id, 'code', {
            type: 'aside',
            question,
            ...(asked._tag === 'Success'
              ? { answer: asked.success }
              : { answer: '', error: asked.failure }),
          });
          if (asked._tag === 'Failure')
            return yield* new HarnessFailed({
              harness: session.harness,
              why: asked.failure,
            });
        }),
      fork: (id: string, fork: string, at: string) =>
        Effect.gen(function* () {
          const session = yield* found(id);
          if (drivers[session.harness].fork === null)
            return yield* notForkable(session);
          yield* forkPoint(store, session, at);
          const now = yield* Clock.currentTimeMillis;
          return yield* store.sessions.insert({
            ...session,
            id: fork,
            native: null,
            state: 'idle',
            needsYou: false,
            forkedFrom: { session: id, record: at },
            settledAt: null,
            createdAt: now,
            activeAt: now,
          });
        }),
      skills: (project: string, harness: Harness) =>
        Effect.gen(function* () {
          const found = yield* store.projects.get(project);
          if (found === null) return yield* new ProjectNotFound({ project });
          yield* enabled(harness);
          return yield* drivers[harness]
            .skills(found.path)
            .pipe(
              Effect.mapError((why) => new HarnessFailed({ harness, why })),
            );
        }),
    };
  });

export type Run = Effect.Success<ReturnType<typeof openRun>>;
