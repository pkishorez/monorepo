import type { Scope } from 'effect';
import {
  Deferred,
  Duration,
  Effect,
  Exit,
  Fiber,
  Option,
  Stream,
} from 'effect';
import {
  Failed,
  NoRequest,
  NoSession,
  type AgentError,
  type AgentService,
  type Answer,
  type Batching,
  type Entry,
  type Harness,
  type Live,
  type Request,
  type RunInput,
} from './contract/index.ts';
import type { Reply } from '../projection/index.ts';
import { Event, Step, type Adapter, type Piece } from './adapters/index.ts';
import { makeFeed, type Feed } from './feed.ts';

export const BATCHING: Batching = { words: 200, every: Duration.seconds(5) };

const START_WAIT = Duration.seconds(30);

interface Buffer {
  readonly block: string;
  readonly channel: Piece['channel'];
  readonly agent: string | null;
  readonly offset: number;
  text: string;
  generation: number;
}

interface Run {
  readonly input: RunInput;
  readonly feed: Feed<Entry, AgentError>;
  readonly begun: Deferred.Deferred<Feed<Entry, AgentError>>;
  readonly host: Run | undefined;
  readonly open: Map<string, Request>;
  readonly answering: Map<string, Reply>;
  readonly texts: Map<string, string>;
  session: string | undefined;
  last: string | undefined;
  buffer: Buffer | undefined;
  generation: number;
  timer:
    | { readonly generation: number; readonly every: Duration.Input }
    | undefined;
  ended: boolean;
}

const messageOf = (error: AgentError): string =>
  error._tag === 'Failed'
    ? error.message
    : error._tag === 'Unsupported'
      ? `${error.feature} is not supported`
      : error._tag === 'NoSession'
        ? `No session ${error.session}`
        : `No request ${error.request}`;

const wordsOf = (text: string): number => {
  const trimmed = text.trim();
  return trimmed === '' ? 0 : trimmed.split(/\s+/).length;
};

export const makeCore = <H extends Harness>(
  adapter: Adapter<H>,
): Effect.Effect<AgentService<H>, never, Scope.Scope> =>
  Effect.gen(function* () {
    const scope = yield* Effect.scope;
    const active = new Map<string, Array<Run>>();
    const watchers = new Map<string, Feed<Live, never>>();

    const watcher = (session: string) => {
      const found = watchers.get(session);
      if (found !== undefined) return found;
      const made = makeFeed<Live>('last');
      watchers.set(session, made);
      return made;
    };

    const liveOf = (session: string): Live => {
      const runs = active.get(session) ?? [];
      return {
        session,
        harness: adapter.harness,
        running: runs.length > 0,
        requests: runs.flatMap((run) => [...run.open.values()]),
      };
    };

    const changed = (session: string | undefined) => {
      if (session !== undefined) watcher(session).publish(liveOf(session));
    };

    const publish = (run: Run, event: Event) => {
      if (run.session === undefined) return;
      run.feed.publish({
        v: 1,
        harness: adapter.harness,
        session: run.session,
        at: Date.now(),
        event,
      });
    };

    const sendText = (run: Run, piece: Piece, offset: number) => {
      run.texts.set(
        piece.block,
        (run.texts.get(piece.block) ?? '') + piece.text,
      );
      if (piece.agent === null && piece.channel === 'text')
        run.last = piece.block;
      publish(
        run,
        Event.Text({
          block: piece.block,
          channel: piece.channel,
          agent: piece.agent,
          offset,
          text: piece.text,
        }),
      );
    };

    const flush = (run: Run) => {
      const buffer = run.buffer;
      run.buffer = undefined;
      if (buffer === undefined || buffer.text === '') return;
      sendText(run, buffer, buffer.offset);
    };

    const batchingOf = (run: Run): Batching | 'raw' =>
      run.input.stream ?? BATCHING;

    const add = (run: Run, piece: Piece) => {
      const batching = batchingOf(run);
      if (batching === 'raw') {
        run.texts.set(
          piece.block,
          (run.texts.get(piece.block) ?? '') + piece.text,
        );
        if (piece.agent === null && piece.channel === 'text')
          run.last = piece.block;
        return;
      }
      if (run.buffer !== undefined && run.buffer.block !== piece.block)
        flush(run);
      if (run.buffer === undefined) {
        run.generation += 1;
        const generation = run.generation;
        run.buffer = {
          block: piece.block,
          channel: piece.channel,
          agent: piece.agent,
          offset: (run.texts.get(piece.block) ?? '').length,
          text: '',
          generation,
        };
        run.timer = { generation, every: batching.every };
      }
      run.buffer.text += piece.text;
      if (wordsOf(run.buffer.text) >= batching.words) flush(run);
    };

    const startTimer = (run: Run) =>
      Effect.suspend(() => {
        const timer = run.timer;
        run.timer = undefined;
        if (timer === undefined) return Effect.void;
        return Effect.sleep(timer.every).pipe(
          Effect.andThen(
            Effect.sync(() => {
              if (run.buffer?.generation === timer.generation) flush(run);
            }),
          ),
          Effect.forkIn(scope),
          Effect.asVoid,
        );
      });

    const complete = (run: Run, piece: Piece) => {
      if (run.buffer?.block === piece.block) flush(run);
      const sent = run.texts.get(piece.block) ?? '';
      if (!piece.text.startsWith(sent)) {
        publish(run, Event.Drift({ block: piece.block, text: piece.text }));
        return;
      }
      const rest = piece.text.slice(sent.length);
      if (rest !== '') sendText(run, { ...piece, text: rest }, sent.length);
    };

    const finish = (run: Run, ended: Extract<Step, { _tag: 'Ended' }>) => {
      if (run.ended) return;
      flush(run);
      for (const [id, reply] of run.answering)
        publish(run, Event.Answered({ request: id, reply }));
      run.answering.clear();
      for (const id of run.open.keys())
        publish(run, Event.Expired({ request: id }));
      run.open.clear();
      const last = run.last === undefined ? undefined : run.texts.get(run.last);
      publish(
        run,
        Event.Ended({
          status: ended.status,
          native: ended.native,
          ...(ended.at === undefined ? {} : { at: ended.at }),
          ...(ended.error === undefined ? {} : { error: ended.error }),
          ...(last === undefined ? {} : { text: last }),
        }),
      );
      run.ended = true;
      run.feed.end();
      if (run.session !== undefined) {
        const runs = (active.get(run.session) ?? []).filter(
          (one) => one !== run,
        );
        if (runs.length === 0) active.delete(run.session);
        else active.set(run.session, runs);
        changed(run.session);
      }
    };

    const oldest = (session: string): Run | undefined =>
      active.get(session)?.[0];

    const begin = (run: Run, feed: Feed<Entry, AgentError>) =>
      Deferred.doneUnsafe(run.begun, Exit.succeed(feed));

    const handle = (run: Run, step: Step) => {
      if (run.ended) return;
      switch (step._tag) {
        case 'Started': {
          const host =
            step.joined === true
              ? (oldest(step.session) ?? run.host)
              : undefined;
          if (host !== undefined) {
            run.ended = true;
            begin(run, host.feed);
            return;
          }
          run.session = step.session;
          active.set(step.session, [...(active.get(step.session) ?? []), run]);
          publish(run, Event.Started({ session: step.session }));
          publish(
            run,
            Event.Prompted({
              prompt: run.input.prompt,
              images: run.input.images ?? [],
            }),
          );
          changed(run.session);
          begin(run, run.feed);
          return;
        }
        case 'Queued':
          publish(run, Event.Queued({ position: step.position }));
          return;
        case 'Record': {
          const raw = batchingOf(run) === 'raw';
          if (step.delta !== undefined) add(run, step.delta);
          if (step.transient || step.delta !== undefined) {
            if (raw) publish(run, Event.Record({ record: step.record }));
            return;
          }
          flush(run);
          for (const piece of step.whole) complete(run, piece);
          publish(run, Event.Record({ record: step.record }));
          return;
        }
        case 'Requested':
          flush(run);
          run.open.set(step.request.id, step.request);
          publish(run, Event.Requested({ request: step.request }));
          changed(run.session);
          return;
        case 'Steered':
          flush(run);
          publish(run, Event.Steered({ message: step.message }));
          return;
        case 'Ended':
          finish(run, step);
          return;
      }
    };

    const drive = (
      input: RunInput,
      steps: Stream.Stream<Step, AgentError>,
      host?: Run,
    ) =>
      Effect.gen(function* () {
        const run: Run = {
          input,
          feed: makeFeed<Entry, AgentError>('all'),
          begun: yield* Deferred.make<Feed<Entry, AgentError>>(),
          host,
          open: new Map(),
          answering: new Map(),
          texts: new Map(),
          session: undefined,
          last: undefined,
          buffer: undefined,
          generation: 0,
          timer: undefined,
          ended: false,
        };
        const fiber = yield* Stream.runForEach(steps, (step) =>
          Effect.sync(() => handle(run, step)).pipe(
            Effect.andThen(startTimer(run)),
          ),
        ).pipe(
          Effect.matchEffect({
            onSuccess: () =>
              Effect.sync(() =>
                finish(
                  run,
                  Step.Ended({
                    status: 'failed',
                    error: `${adapter.harness} ended the Run without an end`,
                    native: null,
                  }),
                ),
              ),
            onFailure: (error) =>
              Effect.sync(() => {
                if (run.session === undefined) run.feed.fail(error);
                else
                  finish(
                    run,
                    Step.Ended({
                      status: 'failed',
                      error: messageOf(error),
                      native: null,
                    }),
                  );
              }),
          }),
          Effect.ensuring(Effect.sync(() => begin(run, run.feed))),
          Effect.forkIn(scope),
        );
        return { run, fiber };
      });

    const read = ({ run }: { readonly run: Run }) =>
      Stream.unwrap(Effect.map(Deferred.await(run.begun), (feed) => feed.read));

    const stop = ({
      run,
      fiber,
    }: {
      readonly run: Run;
      readonly fiber: Fiber.Fiber<void>;
    }) =>
      Deferred.await(run.begun).pipe(
        Effect.timeoutOption(START_WAIT),
        Effect.flatMap((begun) => {
          if (Option.isNone(begun)) return Fiber.interrupt(fiber);
          if (run.ended || run.session === undefined) return Effect.void;
          return Effect.ignore(adapter.cancel(run.session));
        }),
      );

    const service: AgentService<H> = {
      harness: adapter.harness,
      capabilities: adapter.capabilities,
      status: adapter.status,
      run: (input) =>
        Stream.unwrap(Effect.map(drive(input, adapter.run(input)), read)),
      fork: (input) =>
        Stream.unwrap(Effect.map(drive(input, adapter.fork(input)), read)),
      send: (input) =>
        Stream.unwrap(
          Effect.suspend(() =>
            Effect.map(
              drive(input, adapter.send(input), oldest(input.session)),
              read,
            ),
          ),
        ),
      respond: (session, id, reply) =>
        Effect.suspend(() => {
          const runs = active.get(session);
          if (runs === undefined)
            return Effect.fail(new NoSession({ session }));
          const run = runs.find((one) => one.open.has(id));
          const request = run?.open.get(id);
          if (run === undefined || request === undefined)
            return Effect.fail(new NoRequest({ session, request: id }));
          run.open.delete(id);
          run.answering.set(id, reply);
          return adapter.respond(session, request, reply).pipe(
            Effect.matchEffect({
              onSuccess: () =>
                Effect.sync(() => {
                  if (!run.answering.delete(id)) return;
                  publish(run, Event.Answered({ request: id, reply }));
                  changed(session);
                }),
              onFailure: (error) =>
                Effect.suspend(() => {
                  if (run.answering.delete(id) && !run.ended)
                    run.open.set(id, request);
                  return Effect.fail(error);
                }),
            }),
          );
        }),
      cancel: (session) =>
        Effect.suspend(() =>
          active.has(session)
            ? adapter.cancel(session)
            : Effect.fail(new NoSession({ session })),
        ),
      watch: (session) =>
        Stream.unwrap(
          Effect.sync(() => {
            const feed = watcher(session);
            feed.publish(liveOf(session));
            return feed.read;
          }),
        ),
      ask: ({ onRequest, ...input }) =>
        Effect.acquireUseRelease(
          drive(input, adapter.run(input)),
          (driven) =>
            Effect.gen(function* () {
              let answer: Answer | undefined;
              yield* read(driven).pipe(
                Stream.runForEach((entry) => {
                  const event = entry.event;
                  if (event._tag === 'Requested')
                    return Effect.flatMap(onRequest(event.request), (reply) =>
                      service.respond(entry.session, event.request.id, reply),
                    ).pipe(
                      Effect.catchTags({
                        NoSession: () => Effect.void,
                        NoRequest: () => Effect.void,
                      }),
                    );
                  if (event._tag === 'Ended')
                    answer = {
                      session: entry.session,
                      status: event.status,
                      text: event.text ?? '',
                      ...(event.error === undefined
                        ? {}
                        : { error: event.error }),
                    };
                  return Effect.void;
                }),
              );
              if (answer === undefined)
                return yield* new Failed({ message: 'The Run gave no end' });
              return answer;
            }),
          (driven) =>
            driven.run.ended ? Effect.void : Effect.forkIn(stop(driven), scope),
        ),
    };

    return service;
  });
