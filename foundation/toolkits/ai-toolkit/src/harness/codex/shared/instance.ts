import {
  Deferred,
  Effect,
  PubSub,
  Queue,
  type Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import {
  CodexError,
  type Answer,
  type Live,
  type Method,
  type Params,
  type RequestId,
  type Result,
  type ServerNotification,
  type ServerRequest,
  type ThreadStartParams,
  type Turn,
  type TurnInput,
  type TurnStatus,
} from '../contract/index.ts';
import type { Connection, Message } from './driver.ts';
import { makeJobs } from './jobs.ts';
import { Out, Own } from './out.ts';

export interface Opened {
  readonly id: string;
  readonly cwd: string;
  readonly model: string;
  readonly settings: Settings;
  readonly tell: (own: Own) => Effect.Effect<void>;
  readonly hold: Effect.Effect<Effect.Effect<void>>;
}

export type Settings = Pick<
  ThreadStartParams,
  'config' | 'baseInstructions' | 'developerInstructions'
>;

export interface Instance {
  readonly id: string;
  readonly settings: Settings;
  readonly busy: Effect.Effect<boolean>;
  readonly reopen: Effect.Effect<void>;
  readonly close: Effect.Effect<void>;
  readonly stopJob: (job: string) => Effect.Effect<void, CodexError>;
  readonly state: SubscriptionRef.SubscriptionRef<Live>;
  readonly gone: Deferred.Deferred<void>;
  readonly queue: (
    turn: TurnInput,
    release: Effect.Effect<void>,
  ) => Effect.Effect<Stream.Stream<Out>>;
  readonly join: (
    turn: TurnInput,
    release: Effect.Effect<void>,
  ) => Effect.Effect<Stream.Stream<Out> | undefined>;
  readonly respond: (
    requestId: RequestId,
    answer: Answer,
  ) => Effect.Effect<void, CodexError>;
  readonly cancel: Effect.Effect<void>;
  readonly request: <M extends Method>(
    method: M,
    params: Params<M>,
  ) => Effect.Effect<Result<M>, CodexError>;
}

interface Run {
  readonly input: TurnInput;
  readonly release: Effect.Effect<void>;
  readonly out: PubSub.PubSub<Out>;
  readonly ended: Deferred.Deferred<void>;
  readonly started: Deferred.Deferred<string, CodexError>;
  readonly steers: Set<string>;
  turnId?: string;
  early?: Turn;
  cancelled: boolean;
  finished: boolean;
  result?: string;
}

const CANCEL_WAIT = '5 seconds';

const statuses: Record<TurnStatus, 'completed' | 'cancelled' | 'failed'> = {
  completed: 'completed',
  interrupted: 'cancelled',
  failed: 'failed',
  inProgress: 'failed',
};

const versionOf = (userAgent: string): string | undefined =>
  /^[^/]+\/(\S+)/.exec(userAgent)?.[1];

const isRequest = (message: Message): message is ServerRequest =>
  'id' in message;

export const make = (
  connection: Connection,
  opened: Opened,
): Effect.Effect<Instance, never, Scope.Scope> =>
  Effect.gen(function* () {
    const { id, tell } = opened;
    const version = versionOf(connection.about.userAgent);
    const state = yield* SubscriptionRef.make<Live>({
      session: id,
      status: 'ready',
      queue: 0,
      requests: [],
      cwd: opened.cwd,
      model: opened.model,
    });
    const gone = yield* Deferred.make<void>();
    const waiting = yield* Queue.unbounded<Run>();
    const pending = new Set<Run>();
    let current: Run | undefined;
    let requests: ReadonlyArray<ServerRequest> = [];
    let dead: CodexError | undefined;
    let closing = false;
    let releaseJobs: Effect.Effect<void> | undefined;

    const jobs = makeJobs(
      id,
      connection,
      () => current !== undefined,
      (job) =>
        Effect.gen(function* () {
          if (job.status === 'running' && releaseJobs === undefined)
            releaseJobs = yield* opened.hold;
          yield* tell(Own.Job({ session: id, job }));
          if (jobs.running() || releaseJobs === undefined) return;
          yield* Effect.forkDetach(releaseJobs);
          releaseJobs = undefined;
        }),
    );

    const show = Effect.suspend(() => {
      const turnId = current?.turnId;
      const live: Live = {
        session: id,
        status:
          current === undefined
            ? 'ready'
            : turnId === undefined
              ? 'starting'
              : 'running',
        queue: pending.size - (current === undefined ? 0 : 1),
        requests,
        ...(turnId === undefined ? {} : { turnId }),
        cwd: opened.cwd,
        model: opened.model,
      };
      return SubscriptionRef.set(state, live);
    });

    const publish = (run: Run, out: Out) => PubSub.publish(run.out, out);

    const finish = (run: Run, ended: Extract<Out, { _tag: 'Ended' }>) =>
      Effect.gen(function* () {
        if (run.finished) return;
        run.finished = true;
        pending.delete(run);
        if (current === run) current = undefined;
        yield* show;
        if (dead === undefined) yield* jobs.startAgents;
        yield* publish(run, ended);
        yield* Deferred.succeed(run.ended, undefined);
        yield* Deferred.fail(
          run.started,
          new CodexError({
            message: 'The Codex Run ended before its turn started',
          }),
        );
        yield* (dead === undefined ? jobs.startCommands : Effect.void).pipe(
          Effect.ensuring(run.release),
          Effect.forkDetach,
        );
      });

    const end = (run: Run, turn: Turn) =>
      finish(
        run,
        Out.Ended({
          status: statuses[turn.status],
          at: turn.id,
          ...(run.result === undefined ? {} : { result: run.result }),
          ...(turn.error === null ? {} : { error: turn.error }),
        }),
      );

    const makeRun = (input: TurnInput, release: Effect.Effect<void>) =>
      Effect.gen(function* () {
        const run: Run = {
          input,
          release,
          out: yield* PubSub.unbounded<Out>({
            replay: Number.MAX_SAFE_INTEGER,
          }),
          ended: yield* Deferred.make<void>(),
          started: yield* Deferred.make<string, CodexError>(),
          steers: new Set(),
          cancelled: false,
          finished: false,
        };
        yield* publish(
          run,
          Out.Started({
            session: id,
            ...(version === undefined ? {} : { version }),
          }),
        );
        return run;
      });

    const wake = (turnId: string) =>
      Effect.gen(function* () {
        const run = yield* makeRun({ input: [] }, yield* opened.hold);
        run.turnId = turnId;
        yield* Deferred.succeed(run.started, turnId);
        pending.add(run);
        current = run;
        yield* show;
        yield* tell(Own.Run({ session: id, run: streamOf(run) }));
      });

    const die = (error: CodexError, expected = false) =>
      Effect.gen(function* () {
        if (dead !== undefined) return;
        dead = error;
        requests = [];
        yield* show;
        for (const run of pending)
          yield* finish(
            run,
            closing
              ? Out.Ended({ status: 'cancelled' })
              : Out.Ended({ status: 'failed', error }),
          );
        yield* jobs.stopAll;
        yield* tell(
          Own.Gone({
            session: id,
            ...(expected ? {} : { error: error.message }),
          }),
        );
        yield* Deferred.succeed(gone, undefined);
      });

    const hear = (message: Message) =>
      Effect.gen(function* () {
        if (isRequest(message)) {
          requests = [...requests, message];
          yield* show;
          const out = Out.Requested({ request: message });
          yield* current === undefined
            ? tell(Own.Out({ session: id, out }))
            : publish(current, out);
          return;
        }
        if (message.method === 'serverRequest/resolved') {
          requests = requests.filter(
            (request) => request.id !== message.params.requestId,
          );
          yield* show;
        }
        yield* jobs.hear(message);
        if (
          current === undefined &&
          message.method === 'turn/started' &&
          message.params.threadId === id
        )
          yield* wake(message.params.turn.id);
        const run = current;
        if (run === undefined)
          return yield* tell(
            Own.Out({ session: id, out: Out.Record({ record: message }) }),
          );
        yield* publish(run, outOf(run, message));
        if (
          message.method === 'item/completed' &&
          message.params.threadId === id
        ) {
          const { item } = message.params;
          if (item.type === 'agentMessage') run.result = item.text;
        }
        if (
          message.method === 'turn/completed' &&
          message.params.threadId === id
        ) {
          const { turn } = message.params;
          if (run.turnId === undefined) run.early = turn;
          else if (run.turnId === turn.id) yield* end(run, turn);
        }
      });

    const outOf = (run: Run, message: ServerNotification): Out => {
      if (message.method === 'item/completed') {
        const { item } = message.params;
        if (
          item.type === 'userMessage' &&
          item.clientId !== null &&
          run.steers.delete(item.clientId)
        )
          return Out.Steered({ message });
      }
      return Out.Record({ record: message });
    };

    const interrupt = (run: Run, turnId: string) =>
      Effect.gen(function* () {
        yield* connection
          .request('turn/interrupt', { threadId: id, turnId })
          .pipe(Effect.timeoutOption(CANCEL_WAIT), Effect.ignore);
        const ended = yield* Deferred.await(run.ended).pipe(
          Effect.timeoutOption(CANCEL_WAIT),
        );
        if (ended._tag === 'None')
          yield* finish(run, Out.Ended({ status: 'cancelled', at: turnId }));
      });

    const execute = (run: Run) =>
      Effect.gen(function* () {
        if (run.finished) return;
        if (run.cancelled)
          return yield* finish(run, Out.Ended({ status: 'cancelled' }));
        while (current !== undefined) yield* Deferred.await(current.ended);
        if (run.finished) return;
        current = run;
        yield* show;
        const answer = yield* connection
          .request('turn/start', { ...run.input, threadId: id })
          .pipe(Effect.result);
        if (answer._tag === 'Failure') {
          yield* Deferred.fail(run.started, answer.failure);
          return yield* finish(
            run,
            Out.Ended({ status: 'failed', error: answer.failure }),
          );
        }
        run.turnId = answer.success.turn.id;
        yield* Deferred.succeed(run.started, run.turnId);
        yield* show;
        if (run.early?.id === run.turnId) return yield* end(run, run.early);
        if (run.cancelled) yield* interrupt(run, run.turnId);
        yield* Deferred.await(run.ended);
      });

    yield* connection.messages.pipe(
      Stream.runForEach(hear),
      Effect.flatMap(() =>
        die(new CodexError({ message: 'codex app-server stopped' })),
      ),
      Effect.catch(die),
      Effect.forkScoped,
    );
    yield* Queue.take(waiting).pipe(
      Effect.flatMap(execute),
      Effect.forever,
      Effect.forkScoped,
    );
    yield* Effect.addFinalizer(() =>
      die(new CodexError({ message: 'The Codex instance stopped' }), true),
    );

    const streamOf = (run: Run) =>
      Stream.fromPubSub(run.out).pipe(
        Stream.takeUntil((out) => out._tag === 'Ended'),
      );

    const queue = (turn: TurnInput, release: Effect.Effect<void>) =>
      Effect.gen(function* () {
        const run = yield* makeRun(turn, release);
        const stream = streamOf(run);
        if (dead !== undefined) {
          yield* finish(run, Out.Ended({ status: 'failed', error: dead }));
          return stream;
        }
        if (pending.size > 0)
          yield* publish(run, Out.Queued({ position: pending.size }));
        pending.add(run);
        yield* Queue.offer(waiting, run);
        yield* show;
        return stream;
      });

    const joinable = (run: Run | undefined): run is Run =>
      run !== undefined && !run.cancelled && !run.finished;

    const join = (turn: TurnInput, release: Effect.Effect<void>) =>
      Effect.gen(function* () {
        const run = current;
        if (!joinable(run)) return undefined;
        const expectedTurnId = yield* Deferred.await(run.started).pipe(
          Effect.option,
        );
        if (expectedTurnId._tag === 'None' || !joinable(run)) return undefined;
        const clientUserMessageId =
          turn.clientUserMessageId ?? crypto.randomUUID();
        run.steers.add(clientUserMessageId);
        const steered = yield* connection
          .request('turn/steer', {
            threadId: id,
            expectedTurnId: expectedTurnId.value,
            clientUserMessageId,
            input: turn.input,
            ...(turn.responsesapiClientMetadata === undefined
              ? {}
              : {
                  responsesapiClientMetadata: turn.responsesapiClientMetadata,
                }),
            ...(turn.responsesapiClientMetadataPatch === undefined
              ? {}
              : {
                  responsesapiClientMetadataPatch:
                    turn.responsesapiClientMetadataPatch,
                }),
          })
          .pipe(Effect.option);
        if (steered._tag === 'None') {
          run.steers.delete(clientUserMessageId);
          return undefined;
        }
        yield* Deferred.await(run.ended).pipe(
          Effect.andThen(release),
          Effect.forkDetach,
        );
        return Stream.map(streamOf(run), (out) =>
          out._tag === 'Started' ? Out.Started({ ...out, joined: true }) : out,
        );
      });

    const respond = (requestId: RequestId, answer: Answer) =>
      Effect.gen(function* () {
        if (!requests.some((request) => request.id === requestId))
          return yield* new CodexError({
            message: `No pending Codex request ${requestId} on ${id}`,
          });
        requests = requests.filter((request) => request.id !== requestId);
        yield* show;
        yield* connection.respond(requestId, answer);
      });

    const cancel = Effect.gen(function* () {
      const run = current ?? [...pending][0];
      if (run === undefined) return;
      run.cancelled = true;
      if (run.turnId !== undefined) yield* interrupt(run, run.turnId);
    });

    return {
      id,
      state,
      gone,
      settings: opened.settings,
      busy: Effect.sync(
        () => jobs.running() || [...pending].some((run) => !run.finished),
      ),
      reopen: die(
        new CodexError({ message: 'Codex reopens with other settings' }),
        true,
      ),
      close: Effect.suspend(() => {
        closing = true;
        return die(new CodexError({ message: 'The session was closed' }), true);
      }),
      stopJob: (job) =>
        Effect.flatMap(jobs.stop(job), (stopped) =>
          stopped
            ? Effect.void
            : Effect.fail(
                new CodexError({ message: `Codex did not stop job ${job}` }),
              ),
        ),
      queue,
      join,
      respond,
      cancel,
      request: connection.request,
    } satisfies Instance;
  });
