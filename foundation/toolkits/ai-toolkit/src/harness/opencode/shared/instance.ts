import {
  Deferred,
  Effect,
  Option,
  Queue,
  Scope,
  Semaphore,
  Stream,
  SubscriptionRef,
} from 'effect';
import type { OpenCodeError } from '../contract/index.js';
import {
  type Answer,
  type Event,
  type Live,
  type Prepare,
  type Prompt,
  type Request,
  type SessionID,
  type Status,
  type UserMessage,
} from '../contract/index.js';
import { type DriverShape, GLOBAL, sessionOf } from './driver.js';
import { makeJobs } from './jobs.js';
import { Out, Own } from './out.js';
import { emit, end, make as makeRun, refuse, stream, type Run } from './run.js';

export interface Instance {
  readonly submit: (prompt: Prompt, prepare?: Prepare) => Effect.Effect<Run>;
  readonly join: (
    message: Prompt,
  ) => Effect.Effect<Option.Option<Run>, OpenCodeError>;
  readonly respond: (
    requestId: string,
    answer: Answer,
  ) => Effect.Effect<void, OpenCodeError>;
  readonly cancel: Effect.Effect<void, OpenCodeError>;
  readonly stopJob: (job: string) => Effect.Effect<void, OpenCodeError>;
  readonly close: Effect.Effect<void>;
  readonly live: Effect.Effect<Option.Option<Live>>;
  readonly changes: Stream.Stream<Live>;
}

export interface InstanceConfig {
  readonly id: SessionID;
  readonly driver: DriverShape;
  readonly release: Effect.Effect<void>;
  readonly hold: Effect.Effect<Effect.Effect<void>>;
  readonly tell: (own: Own) => Effect.Effect<void>;
}

const goneMessage = 'The OpenCode instance is gone';

const requestIdOf = (request: Request): string =>
  request.type === 'permission.asked' ? request.data.id : request.data.form.id;

const statusOf = (event: Event): Status | undefined =>
  event.type === 'session.execution.succeeded'
    ? 'completed'
    : event.type === 'session.execution.interrupted'
      ? 'cancelled'
      : event.type === 'session.execution.failed'
        ? 'failed'
        : undefined;

const settled = (event: Event): string | undefined =>
  event.type === 'permission.replied'
    ? event.data.requestID
    : event.type === 'form.replied' || event.type === 'form.cancelled'
      ? event.data.id
      : undefined;

export const make = ({
  id,
  driver,
  release,
  hold,
  tell,
}: InstanceConfig): Effect.Effect<Instance, never, Scope.Scope> =>
  Effect.gen(function* () {
    const scope = yield* Effect.scope;
    const waiting = yield* Queue.unbounded<Run>();
    const gone = yield* Deferred.make<void>();
    const gate = yield* Semaphore.make(1);
    const jobs = makeJobs(id);
    let current: Run | undefined;
    let queue: ReadonlyArray<Run> = [];
    let requests: ReadonlyArray<Request> = [];
    let steers: ReadonlyArray<UserMessage> = [];
    let listening = false;
    let isGone = false;
    let releaseJobs: Effect.Effect<void> | undefined;

    const live = (): Live => ({
      session: id,
      status: current === undefined ? 'ready' : 'running',
      queue: queue.length,
      requests,
    });
    const state = yield* SubscriptionRef.make(live());
    const show = Effect.suspend(() => SubscriptionRef.set(state, live()));

    const isMain = (event: Event): boolean => {
      const session = sessionOf(event);
      return session === id || session === GLOBAL;
    };

    const finish = (run: Run, ending: Effect.Effect<void>) =>
      Effect.gen(function* () {
        if (current === run) {
          current = undefined;
          steers = [];
          requests = requests.filter((request) => !isMain(request));
        }
        yield* show;
        yield* ending;
      });

    const leave = (error?: string, status: Status = 'failed') =>
      Effect.gen(function* () {
        if (isGone) return;
        isGone = true;
        const runs = [...(current === undefined ? [] : [current]), ...queue];
        queue = [];
        requests = [];
        yield* release;
        for (const run of runs)
          yield* finish(
            run,
            status === 'failed'
              ? end(run, status, error ?? goneMessage)
              : end(run, status),
          );
        for (const job of jobs.stopAll())
          yield* tell(Own.Job({ session: id, job }));
        if (releaseJobs !== undefined) yield* Effect.forkDetach(releaseJobs);
        yield* tell(
          Own.Gone({ session: id, ...(error === undefined ? {} : { error }) }),
        );
        yield* Deferred.succeed(gone, undefined);
      });

    yield* Effect.addFinalizer(() => leave());

    const wake = Effect.gen(function* () {
      const run = yield* makeRun(id, { text: '' }, undefined);
      run.delivered = true;
      current = run;
      yield* Deferred.await(run.done).pipe(
        Effect.andThen(yield* hold),
        Effect.forkDetach,
      );
      yield* show;
      yield* tell(Own.Run({ session: id, run: stream(run) }));
    });

    const publish = (out: Out) =>
      Effect.suspend(() =>
        current === undefined
          ? tell(Own.Out({ session: id, out }))
          : emit(current, out),
      );

    const trackJob = (event: Event) =>
      Effect.gen(function* () {
        const job = jobs.hear(event);
        if (job === undefined) return;
        if (releaseJobs === undefined) releaseJobs = yield* hold;
        yield* tell(Own.Job({ session: id, job }));
        if (jobs.running().length > 0) return;
        yield* Effect.forkDetach(releaseJobs);
        releaseJobs = undefined;
      });

    const deliver = (inbox: string) =>
      Effect.gen(function* () {
        if (current === undefined) return;
        if (inbox === current.inbox) {
          current.delivered = true;
          return;
        }
        const steer = steers.find((message) => message.id === inbox);
        if (steer === undefined) return;
        steers = steers.filter((message) => message !== steer);
        yield* emit(current, Out.Steered({ message: steer }));
      });

    const hear = (event: Event) =>
      Effect.gen(function* () {
        if (isGone) return;
        if (
          event.type === 'permission.asked' ||
          event.type === 'form.created'
        ) {
          requests = [...requests, event];
          yield* show;
          return yield* publish(Out.Requested({ request: event }));
        }
        yield* trackJob(event);
        if (
          current === undefined &&
          event.type === 'session.execution.started' &&
          isMain(event)
        )
          yield* wake;
        yield* publish(Out.Record({ record: event }));
        const answered = settled(event);
        if (answered !== undefined) {
          requests = requests.filter(
            (request) => requestIdOf(request) !== answered,
          );
          yield* show;
        }
        if (!isMain(event)) return;
        if (event.type === 'session.inbox.delivered')
          yield* deliver(event.data.inboxID);
        const status = statusOf(event);
        const run = current;
        if (status === undefined || run === undefined) return;
        if (!run.cancelled && (!run.delivered || steers.length > 0)) return;
        yield* finish(
          run,
          end(
            run,
            status,
            event.type === 'session.execution.failed'
              ? event.data.error.message
              : undefined,
          ),
        );
      });

    const listen = Effect.gen(function* () {
      if (listening) return;
      const events = yield* driver.events(id);
      listening = true;
      yield* events.pipe(
        Stream.runForEach((event) => gate.withPermits(1)(hear(event))),
        Effect.matchEffect({
          onFailure: (error) => leave(error.message),
          onSuccess: () => leave('The OpenCode event stream ended'),
        }),
        Effect.forkIn(scope),
      );
    });

    const execute = (run: Run): Effect.Effect<void> =>
      Effect.gen(function* () {
        while (current !== undefined) yield* Deferred.await(current.done);
        if (isGone) return;
        current = run;
        queue = queue.filter((queued) => queued !== run);
        yield* show;
        if (run.prepare !== undefined) yield* run.prepare(id);
        yield* listen;
        const prompted = yield* gate.withPermits(1)(
          Effect.gen(function* () {
            if (run.cancelled) return false;
            const user = yield* driver.prompt(id, run.prompt);
            run.inbox = user.id;
            return true;
          }),
        );
        if (!prompted) return yield* finish(run, end(run, 'cancelled'));
        if (run.cancelled) yield* driver.interrupt(id);
        yield* Deferred.await(run.done);
      }).pipe(
        Effect.catch((error) => finish(run, refuse(run, error))),
        Scope.provide(scope),
      );

    yield* Queue.take(waiting).pipe(
      Effect.flatMap(execute),
      Effect.forever,
      Effect.forkScoped,
    );

    const instance: Instance = {
      submit: (prompt, prepare) =>
        Effect.gen(function* () {
          const run = yield* makeRun(id, prompt, prepare);
          if (isGone) {
            yield* end(run, 'failed', goneMessage);
            return run;
          }
          const ahead = queue.length + (current === undefined ? 0 : 1);
          queue = [...queue, run];
          yield* show;
          if (ahead > 0) yield* emit(run, Out.Queued({ position: ahead }));
          yield* Queue.offer(waiting, run);
          return run;
        }),
      join: (message) =>
        gate.withPermits(1)(
          Effect.gen(function* () {
            const run = current;
            if (isGone || run === undefined || run.cancelled)
              return Option.none<Run>();
            const user = yield* driver.prompt(id, message, 'steer');
            steers = [...steers, user];
            return Option.some(run);
          }),
        ),
      respond: (requestId, answer) =>
        Effect.suspend(() => {
          const request = requests.find(
            (one) => requestIdOf(one) === requestId,
          );
          const session =
            request === undefined || isMain(request)
              ? id
              : (sessionOf(request) as SessionID);
          return driver.reply(session, requestId, answer);
        }),
      cancel: Effect.suspend(() => {
        const run = current ?? queue[0];
        if (run === undefined) return Effect.void;
        run.cancelled = true;
        return run === current && (run.inbox !== undefined || run.delivered)
          ? driver.interrupt(id)
          : Effect.void;
      }),
      stopJob: (job) => driver.stopJob(id, job),
      close: Effect.gen(function* () {
        if (current !== undefined)
          yield* driver.interrupt(id).pipe(Effect.ignore);
        for (const job of jobs.running())
          yield* driver.stopJob(id, job.id).pipe(Effect.ignore);
        yield* leave(undefined, 'cancelled');
      }),
      live: Effect.sync(() => (isGone ? Option.none() : Option.some(live()))),
      changes: SubscriptionRef.changes(state).pipe(
        Stream.changesWith(
          (a, b) =>
            a.status === b.status &&
            a.queue === b.queue &&
            a.requests === b.requests,
        ),
        Stream.interruptWhen(Deferred.await(gone)),
      ),
    };
    return instance;
  });
