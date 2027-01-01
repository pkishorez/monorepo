import type { Scope } from 'effect';
import {
  type Cause,
  Clock,
  Deferred,
  Effect,
  Fiber,
  FiberSet,
  Queue,
  Stream,
  Struct,
} from 'effect';
import {
  project,
  type Data,
  type Event,
  type Question,
  type Reply,
} from '../projection/index.ts';
import {
  Step,
  type Adapter,
  type OwnStep,
  type Piece,
  type Steps,
} from './adapters/index.ts';
import {
  Failed,
  NoRequest,
  NoSession,
  type AgentError,
  type AgentService,
  type Answer,
  type Harness,
  type Started,
} from './contract/index.ts';
import {
  forgetTexts,
  isOpen,
  makeState,
  snapshot,
  type Asked,
  type Asking,
  type Buffer,
  type Ending,
  type Run,
  type State,
} from './state.ts';

const SAVED_AT = 200;

const SAVED_AFTER = '200 millis';

const START_WAIT = '30 seconds';

const messageOf = (error: AgentError): string => {
  switch (error._tag) {
    case 'Failed':
      return error.message;
    case 'Unsupported':
      return `${error.feature} is not supported`;
    case 'NoSession':
      return `No session ${error.session}`;
    case 'NoRequest':
      return `No request ${error.request}`;
  }
};

const makeRun = (by: Run['by'], input: Run['input'], asking?: Asking): Run => ({
  id: crypto.randomUUID(),
  by,
  input,
  asking,
  started: Deferred.makeUnsafe<Started, AgentError>(),
  state: undefined,
  queued: false,
  begun: false,
  ended: false,
  last: undefined,
  steers: [],
});

export const makeCore = <H extends Harness>(
  adapter: Adapter<H>,
): Effect.Effect<AgentService<H>, never, Scope.Scope> =>
  Effect.gen(function* () {
    const { harness } = adapter;
    const scope = yield* Effect.scope;
    const clock = yield* Clock.Clock;
    const fork = yield* FiberSet.makeRuntime();
    const events = yield* Queue.unbounded<Event, Cause.Done>();
    const states = new Map<string, State>();
    let version: string | null = null;

    const emit = (state: State, run: Run | undefined, data: Data) => {
      if (state.quiet) return;
      Queue.offerUnsafe(events, {
        type: 'record',
        session: state.id,
        run: run?.id ?? null,
        at: clock.currentTimeMillisUnsafe(),
        harness,
        version,
        data,
      });
    };

    const show = (state: State) => {
      const session = snapshot(harness, state);
      const shown = JSON.stringify(session);
      if (!state.quiet && shown !== state.shown)
        Queue.offerUnsafe(events, session);
      state.shown = shown;
      if (state.gone && state.runs.length === 0) states.delete(state.id);
    };

    const stateFor = (session: string, quiet: boolean): State => {
      const found = states.get(session);
      if (found !== undefined) return found;
      const made = makeState(session, quiet);
      states.set(session, made);
      return made;
    };

    const enter = (run: Run, state: State) => {
      run.state = state;
      state.runs.push(run);
      state.latest = run.id;
      state.gone = false;
      state.stopped = undefined;
    };

    const leave = (run: Run) => {
      const runs = run.state?.runs ?? [];
      const index = runs.indexOf(run);
      if (index !== -1) runs.splice(index, 1);
    };

    const save = (
      state: State,
      { run, agent, block, channel, text }: Buffer,
    ) => {
      const saved = state.texts.get(block)?.text ?? '';
      state.texts.set(block, { agent, text: saved + text });
      if (run !== undefined && agent === null && channel === 'text')
        run.last = block;
      emit(state, run, {
        type: 'text',
        block,
        channel,
        agent,
        offset: saved.length,
        text,
      });
    };

    const flush = (state: State, agent: string | null) => {
      const buffer = state.buffers.get(agent);
      state.buffers.delete(agent);
      if (buffer !== undefined && buffer.text !== '') save(state, buffer);
    };

    const flushAll = (state: State) => {
      for (const agent of state.buffers.keys()) flush(state, agent);
    };

    const add = (state: State, run: Run | undefined, piece: Piece) => {
      const open = state.buffers.get(piece.agent);
      if (open?.block === piece.block && open.run === run)
        open.text += piece.text;
      else {
        flush(state, piece.agent);
        const buffer: Buffer = { ...piece, run };
        state.buffers.set(piece.agent, buffer);
        fork(
          Effect.andThen(
            Effect.sleep(SAVED_AFTER),
            Effect.sync(() => {
              if (state.buffers.get(piece.agent) === buffer)
                flush(state, piece.agent);
            }),
          ),
        );
      }
      const { text } = state.buffers.get(piece.agent) ?? piece;
      if (text.length >= SAVED_AT) flush(state, piece.agent);
    };

    const complete = (state: State, run: Run | undefined, piece: Piece) => {
      const saved = state.texts.get(piece.block)?.text ?? '';
      if (piece.text === saved) return;
      if (piece.text.startsWith(saved))
        return save(state, {
          ...piece,
          run,
          text: piece.text.slice(saved.length),
        });
      state.texts.delete(piece.block);
      save(state, { ...piece, run });
    };

    const settle = (state: State, id: string, asked: Asked) => {
      state.questions.delete(id);
      emit(
        state,
        asked.run,
        asked.reply === undefined
          ? { type: 'expired', request: id }
          : { type: 'answered', request: id, reply: asked.reply.value },
      );
    };

    const settleClosed = (state: State) => {
      for (const [id, asked] of state.questions)
        if (!isOpen(state, asked)) settle(state, id, asked);
    };

    const begin = (state: State, run: Run | undefined) => {
      if (run === undefined || run.begun) return;
      run.begun = true;
      state.gone = false;
      state.stopped = undefined;
      if (run.queued) emit(state, run, { type: 'began' });
      show(state);
    };

    const tellPrompt = (state: State, run: Run) => {
      emit(state, run, { type: 'started', by: run.by });
      if (run.input !== undefined)
        emit(state, run, {
          type: 'prompted',
          prompt: run.input.prompt,
          images: run.input.images ?? [],
        });
    };

    const tellUntaken = (state: State, steer: Run) => {
      state.latest = steer.id;
      tellPrompt(state, steer);
      emit(state, steer, { type: 'ended', status: 'cancelled' });
    };

    const finish = (
      state: State,
      run: Run,
      ended: Extract<Step, { _tag: 'Ended' }>,
    ) => {
      if (run.ended) return;
      run.ended = true;
      flush(state, null);
      for (const [agent, buffer] of state.buffers)
        if (buffer.run === run) flush(state, agent);
      const last =
        run.last === undefined ? undefined : state.texts.get(run.last);
      settleClosed(state);
      emit(state, run, { type: 'ended', ...Struct.omit(ended, ['_tag']) });
      for (const steer of run.steers.splice(0)) tellUntaken(state, steer);
      leave(run);
      forgetTexts(state);
      show(state);
      if (run.asking !== undefined)
        Deferred.doneUnsafe(
          run.asking.ended,
          Effect.succeed({
            status: ended.status,
            text: last?.text ?? '',
            ...(ended.error === undefined ? {} : { error: ended.error }),
          }),
        );
    };

    const start = (run: Run, step: Extract<Step, { _tag: 'Started' }>) => {
      const { session } = step;
      if (step.version !== undefined) version = step.version;
      if (step.joined === true) {
        const state = run.state ?? states.get(session);
        const others = (state?.runs ?? []).filter((one) => one !== run);
        const host = others.find((one) => one.begun) ?? others[0];
        leave(run);
        run.ended = true;
        if (state !== undefined) {
          if (host !== undefined) state.latest = host.id;
          if (state.taken > 0) state.taken -= 1;
          else if (host !== undefined) host.steers.push(run);
          else tellUntaken(state, run);
          show(state);
        }
        const id = host?.id ?? state?.latest ?? run.id;
        return Deferred.doneUnsafe(
          run.started,
          Effect.succeed({ session, run: id }),
        );
      }
      const state = stateFor(session, run.asking !== undefined);
      if (run.state === undefined) enter(run, state);
      show(state);
      tellPrompt(state, run);
      Deferred.doneUnsafe(
        run.started,
        Effect.succeed({ session, run: run.id }),
      );
    };

    const openQuestion = (
      state: State,
      run: Run | undefined,
      { id, agent, native }: Extract<Step, { _tag: 'Requested' }>,
    ) => {
      const data: Data = { type: 'asked', request: id, agent, native };
      const message = project({
        id,
        record: {
          type: 'record',
          session: state.id,
          run: null,
          at: 0,
          harness,
          version,
          data,
        },
      });
      const question = message?.parts.find((part) => part.type === 'question');
      if (question === undefined) return;
      state.questions.set(id, {
        question,
        native,
        run,
        agent,
        reply: undefined,
      });
      emit(state, run, data);
      show(state);
      const { asking } = run ?? {};
      if (asking !== undefined) Queue.offerUnsafe(asking.questions, question);
    };

    const handle = (state: State, run: Run | undefined, step: Step) => {
      switch (step._tag) {
        case 'Started':
          return;
        case 'Queued':
          if (run !== undefined) run.queued = true;
          emit(state, run, { type: 'queued', position: step.position });
          return show(state);
        case 'Record': {
          const { agent, record, settles } = step;
          if (step.version !== undefined) version = step.version;
          begin(state, run);
          if (step.delta !== undefined) add(state, run, step.delta);
          if (step.transient === true) return;
          flush(state, agent);
          for (const piece of step.whole ?? []) complete(state, run, piece);
          emit(state, run, { type: 'raw', record });
          const asked =
            settles === undefined ? undefined : state.questions.get(settles);
          if (settles === undefined || asked === undefined) return;
          if (asked.reply !== undefined) return;
          settle(state, settles, asked);
          return show(state);
        }
        case 'Requested':
          begin(state, run);
          flush(state, step.agent);
          return openQuestion(state, run, step);
        case 'Steered':
          flush(state, null);
          if (run !== undefined && run.steers.shift() === undefined)
            state.taken += 1;
          return emit(state, run, { type: 'steered', native: step.native });
        case 'Ended':
          return run === undefined ? undefined : finish(state, run, step);
      }
    };

    const follow = (run: Run, steps: Steps): Effect.Effect<void> =>
      Stream.runForEach(steps, (step) =>
        Effect.sync(() => {
          if (step._tag === 'Started') start(run, step);
          else if (run.state !== undefined && !run.ended)
            handle(run.state, run, step);
        }),
      ).pipe(
        Effect.matchEffect({
          onSuccess: () => Effect.succeed(undefined),
          onFailure: (error) => Effect.succeed(error),
        }),
        Effect.map((error) => {
          if (run.ended) return;
          const failure =
            error ??
            new Failed({ message: `${harness} ended the Run without an end` });
          const { state } = run;
          if (state !== undefined && Deferred.isDoneUnsafe(run.started)) {
            const message = messageOf(failure);
            if (state.runs.length === 1 && state.jobs.size === 0)
              state.stopped = { error: message };
            return finish(
              state,
              run,
              Step.Ended({ status: 'failed', error: message }),
            );
          }
          abandon(run);
          Deferred.doneUnsafe(run.started, Effect.fail(failure));
        }),
      );

    const abandon = (run: Run) => {
      leave(run);
      run.ended = true;
      if (run.state !== undefined) show(run.state);
    };

    const drive = (run: Run, steps: Steps) =>
      Effect.gen(function* () {
        const fiber = yield* Effect.forkIn(follow(run, steps), scope);
        return yield* Deferred.await(run.started).pipe(
          Effect.onInterrupt(() =>
            Deferred.isDoneUnsafe(run.started)
              ? Effect.void
              : Effect.andThen(
                  Fiber.interrupt(fiber),
                  Effect.sync(() => abandon(run)),
                ),
          ),
        );
      });

    const own = (step: OwnStep): Effect.Effect<void> =>
      Effect.suspend(() => {
        const state = states.get(step.session);
        if (state === undefined) return Effect.void;
        switch (step._tag) {
          case 'Run': {
            const run = makeRun('agent', undefined);
            enter(run, state);
            return Effect.asVoid(Effect.forkIn(follow(run, step.run), scope));
          }
          case 'Step':
            handle(state, undefined, step.step);
            return Effect.void;
          case 'Job':
            if (step.status === 'running') {
              state.jobs.set(step.job.id, step.job);
              emit(state, undefined, { type: 'jobStarted', job: step.job });
            } else endJob(state, step.job.id, step.job.call, step.status);
            show(state);
            return Effect.void;
          case 'Gone':
            flushAll(state);
            state.gone = true;
            if (step.error !== undefined) state.stopped = { error: step.error };
            if (state.runs.length === 0)
              for (const [id, asked] of state.questions)
                settle(state, id, asked);
            show(state);
            return Effect.void;
        }
      });

    const endJob = (
      state: State,
      id: string,
      call: string | undefined,
      status: Extract<Data, { type: 'jobEnded' }>['status'],
    ) => {
      const agents = [id, ...(call === undefined ? [] : [call])];
      for (const agent of agents) flush(state, agent);
      state.jobs.delete(id);
      for (const [request, asked] of state.questions)
        if (asked.agent !== null && agents.includes(asked.agent))
          settle(state, request, asked);
      settleClosed(state);
      emit(state, undefined, { type: 'jobEnded', job: id, status });
    };

    const respond = (session: string, id: string, reply: Reply) =>
      Effect.suspend(() => {
        const state = states.get(session);
        if (state === undefined) return Effect.fail(new NoSession({ session }));
        const asked = state.questions.get(id);
        if (asked === undefined || asked.reply !== undefined)
          return Effect.fail(new NoRequest({ session, request: id }));
        asked.reply = { value: reply };
        return adapter.respond(session, asked.native, reply).pipe(
          Effect.tapError(() =>
            Effect.sync(() => {
              asked.reply = undefined;
            }),
          ),
          Effect.andThen(
            Effect.sync(() => {
              if (state.questions.get(id) !== asked) return;
              settle(state, id, asked);
              show(state);
            }),
          ),
        );
      });

    const opened = (session: string) =>
      Effect.suspend(() => {
        const run = states.get(session)?.runs[0];
        return run === undefined
          ? Effect.void
          : Effect.ignore(Deferred.await(run.started));
      });

    const close = (session: string) =>
      Effect.andThen(
        Effect.andThen(opened(session), Effect.ignore(adapter.close(session))),
        Effect.sync(() => {
          const state = stateFor(session, false);
          state.stopped = {};
          state.gone = true;
          show(state);
        }),
      );

    const answerAll = (
      session: string,
      asking: Asking,
      onRequest: (question: Question) => Effect.Effect<Reply>,
    ) =>
      Queue.take(asking.questions).pipe(
        Effect.flatMap((question) =>
          Effect.flatMap(onRequest(question), (reply) =>
            respond(session, question.request, reply),
          ),
        ),
        Effect.catchTags({
          NoSession: () => Effect.void,
          NoRequest: () => Effect.void,
        }),
        Effect.forever,
      );

    yield* Effect.addFinalizer(() =>
      Effect.suspend(() => {
        for (const state of states.values()) flushAll(state);
        Queue.endUnsafe(events);
        return Effect.forEach(
          states.keys(),
          (session) => Effect.ignore(adapter.close(session)),
          { concurrency: 'unbounded', discard: true },
        );
      }),
    );
    const owns = yield* adapter.listen;
    yield* Effect.forkScoped(Stream.runForEach(owns, own));

    const service: AgentService<H> = {
      harness,
      status: adapter.status,
      events: Stream.fromQueue(events),
      start: (input) =>
        Effect.suspend(() =>
          drive(makeRun('user', input), adapter.start(input, true)),
        ),
      send: (input) =>
        Effect.suspend(() => {
          const run = makeRun('user', input);
          const state = stateFor(input.session, false);
          enter(run, state);
          show(state);
          return drive(run, adapter.send(input));
        }),
      fork: (input) =>
        Effect.suspend(() =>
          drive(makeRun('user', input), adapter.fork(input)),
        ),
      respond,
      cancel: (session) =>
        Effect.suspend(() => {
          const run = states.get(session)?.runs[0];
          if (run === undefined) return Effect.fail(new NoSession({ session }));
          return Effect.andThen(
            opened(session),
            Effect.suspend(() =>
              run.ended ? Effect.void : adapter.cancel(session),
            ),
          );
        }),
      stopJob: (session, job) =>
        Effect.suspend(() =>
          states.get(session)?.jobs.has(job) === true
            ? adapter.stopJob(session, job)
            : Effect.fail(new Failed({ message: `No job ${job} is running` })),
        ),
      close,
      ask: ({ onRequest, ...input }) =>
        Effect.acquireUseRelease(
          Effect.gen(function* () {
            const asking: Asking = {
              questions: yield* Queue.unbounded<Question>(),
              ended: yield* Deferred.make<Ending>(),
            };
            const run = makeRun('user', input, asking);
            const fiber = yield* Effect.forkIn(
              follow(run, adapter.start(input, false)),
              scope,
            );
            return { asking, run, fiber };
          }),
          ({ asking, run }) =>
            Effect.gen(function* () {
              const { session } = yield* Deferred.await(run.started);
              const ending = yield* Effect.raceFirst(
                Deferred.await(asking.ended),
                answerAll(session, asking, onRequest),
              );
              return { session, ...ending } satisfies Answer;
            }),
          ({ run, fiber }) =>
            Deferred.await(run.started).pipe(
              Effect.timeout(START_WAIT),
              Effect.matchEffect({
                onFailure: () => Fiber.interrupt(fiber),
                onSuccess: ({ session }) =>
                  Effect.andThen(
                    Effect.ignore(adapter.close(session)),
                    Effect.sync(() => states.delete(session)),
                  ),
              }),
              Effect.forkIn(scope),
              Effect.flatMap((closing) =>
                Deferred.isDoneUnsafe(run.started)
                  ? Fiber.join(closing)
                  : Effect.void,
              ),
              Effect.asVoid,
            ),
        ),
    };
    return service;
  });
