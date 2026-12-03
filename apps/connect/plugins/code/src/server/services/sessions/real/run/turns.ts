import {
  Clock,
  Deferred,
  Effect,
  Exit,
  Fiber,
  Semaphore,
  Stream,
  SubscriptionRef,
} from 'effect';
import type { Session, SessionState } from '../../../../../plugin.ts';
import type { Drivers, Out, Turn } from '../../../harnesses/contract/index.ts';
import type { StoreService } from '../../../store/contract/index.ts';
import { forkPoint } from '../read/chain.ts';
import { merged, type Prompt, recordOf, wordsOf } from './prompts.ts';

type Status = 'completed' | 'cancelled' | 'failed';

interface Running {
  readonly native: Deferred.Deferred<string, string>;
  readonly ended: Deferred.Deferred<void>;
  readonly steers: Array<Prompt>;
  readonly waiting: Array<Prompt>;
  readers: number;
  taken: number;
  cancelling: boolean;
  status: Status;
  watcher: Fiber.Fiber<unknown> | undefined;
}

const STATE: Readonly<Record<Status, SessionState>> = {
  completed: 'idle',
  cancelled: 'cancelled',
  failed: 'failed',
};

const NEVER_STARTED = 'It stopped before it started.';

export interface Begun {
  readonly prompt: string;
  readonly started: Effect.Effect<string, string>;
  readonly ended: Effect.Effect<void>;
}

type Asked = ReadonlyMap<string, ReadonlyArray<string>>;

const sameIds = (one: ReadonlyArray<string>, other: ReadonlyArray<string>) =>
  one.length === other.length && one.every((id, at) => other[at] === id);

const turnOf = (session: Session, prompt: Prompt): Turn => ({
  folder: session.folder,
  text: wordsOf(prompt),
  images: prompt.images,
  settings: session,
});

export const openTurns = (store: StoreService, drivers: Drivers) =>
  Effect.gen(function* () {
    const scope = yield* Effect.scope;
    const runs = new Map<string, Running>();
    const locks = new Map<string, Semaphore.Semaphore>();
    const asked = yield* SubscriptionRef.make<Asked>(new Map());
    const seen = new WeakSet<object>();

    const locked =
      (id: string) =>
      <A, E>(effect: Effect.Effect<A, E>) => {
        const lock = locks.get(id) ?? Semaphore.makeUnsafe(1);
        locks.set(id, lock);
        return lock.withPermits(1)(effect);
      };

    const inBackground = <A, E>(effect: Effect.Effect<A, E>) =>
      Effect.forkIn(effect, scope);

    const setAsked = (id: string, ids: ReadonlyArray<string>) =>
      Effect.gen(function* () {
        yield* SubscriptionRef.update(asked, (now) =>
          new Map(now).set(id, ids),
        );
        const found = yield* store.sessions.get(id);
        const needsYou = ids.length > 0;
        if (found !== null && found.value.needsYou !== needsYou)
          yield* store.sessions.update(id, { needsYou });
      });

    const watch = (session: Session, native: string) =>
      inBackground(
        drivers[session.harness]
          .questions(native)
          .pipe(Stream.runForEach((ids) => setAsked(session.id, ids))),
      );

    const keep = (
      session: Session,
      run: Running,
      out: Out,
      steer: Prompt | null,
    ) =>
      Effect.gen(function* () {
        if (seen.has(out)) return;
        seen.add(out);
        if (steer !== null && out._tag === 'Started') {
          run.taken += 1;
          yield* store.records.append(session.id, 'code', recordOf(steer));
        }
        const first =
          steer === null &&
          out._tag === 'Started' &&
          !Deferred.isDoneUnsafe(run.native);
        if (first && session.native !== out.id)
          yield* store.sessions.update(session.id, { native: out.id });
        yield* store.records.append(session.id, session.harness, out);
        if (first) {
          run.watcher = yield* watch(session, out.id);
          Deferred.doneUnsafe(run.native, Exit.succeed(out.id));
        }
        if (out._tag === 'Steered') run.taken += 1;
        if (out._tag === 'Ended') run.status = out.status;
      });

    const finish = (session: Session, run: Running) =>
      Effect.gen(function* () {
        if (run.watcher !== undefined) yield* Fiber.interrupt(run.watcher);
        runs.delete(session.id);
        yield* setAsked(session.id, []);
        const now = yield* store.sessions.get(session.id);
        if (now === null) return;
        const left = [...run.steers.slice(run.taken), ...run.waiting];
        if (left.length > 0) {
          yield* begin(now.value, merged(left));
          return;
        }
        yield* store.sessions.update(session.id, {
          state: STATE[run.status],
          activeAt: yield* Clock.currentTimeMillis,
        });
      }).pipe(Effect.ensuring(Deferred.done(run.ended, Exit.void)));

    const read = (
      session: Session,
      run: Running,
      outs: Stream.Stream<Out, string>,
      steer: Prompt | null,
    ) =>
      Stream.runForEach(outs, (out) =>
        locked(session.id)(keep(session, run, out, steer)),
      ).pipe(
        Effect.catch((why) =>
          Effect.gen(function* () {
            if (steer !== null)
              return yield* Effect.logWarning('a steer failed', why);
            run.status = 'failed';
            if (!Deferred.isDoneUnsafe(run.native))
              Deferred.doneUnsafe(run.native, Exit.fail(why));
            yield* store.records.append(session.id, 'code', {
              type: 'error',
              message: why,
            });
          }),
        ),
        Effect.onExit((exit) => {
          if (Exit.hasInterrupts(exit)) return Effect.void;
          if (steer === null && !Deferred.isDoneUnsafe(run.native))
            Deferred.doneUnsafe(run.native, Exit.fail(NEVER_STARTED));
          return locked(session.id)(
            Effect.suspend(() => {
              run.readers -= 1;
              return run.readers === 0 ? finish(session, run) : Effect.void;
            }),
          );
        }),
      );

    const firstOf = (
      session: Session,
      turn: Turn,
    ): Stream.Stream<Out, string> => {
      const driver = drivers[session.harness];
      if (session.native !== null)
        return driver.send(session.native, turn, 'queue');
      const from = session.forkedFrom;
      if (from === null) return driver.create(turn);
      const fork = driver.fork;
      if (fork === null)
        return Stream.fail('This harness cannot start from a Fork.');
      return Stream.unwrap(
        forkPoint(store, session, from.record).pipe(
          Effect.map((point) => fork(point, turn)),
          Effect.mapError(({ why }) => why),
        ),
      );
    };

    const begin = (session: Session, prompt: Prompt): Effect.Effect<Begun> =>
      Effect.gen(function* () {
        const record = yield* store.records.append(
          session.id,
          'code',
          recordOf(prompt),
        );
        yield* store.sessions.update(session.id, {
          state: 'running',
          needsYou: false,
          activeAt: record.at,
        });
        const run: Running = {
          native: Deferred.makeUnsafe(),
          ended: Deferred.makeUnsafe(),
          steers: [],
          waiting: [],
          readers: 1,
          taken: 0,
          cancelling: false,
          status: 'completed',
          watcher: undefined,
        };
        runs.set(session.id, run);
        yield* inBackground(
          read(session, run, firstOf(session, turnOf(session, prompt)), null),
        );
        return {
          prompt: record.id,
          started: Deferred.await(run.native),
          ended: Deferred.await(run.ended),
        };
      });

    const steer = (session: Session, run: Running, prompt: Prompt) =>
      Effect.gen(function* () {
        run.steers.push(prompt);
        run.readers += 1;
        const outs = Stream.unwrap(
          Effect.map(Effect.option(Deferred.await(run.native)), (native) =>
            native._tag === 'None'
              ? Stream.empty
              : drivers[session.harness].send(
                  native.value,
                  turnOf(session, prompt),
                  'steer',
                ),
          ),
        );
        yield* inBackground(read(session, run, outs, prompt));
      });

    return {
      send: (session: Session, prompt: Prompt) =>
        locked(session.id)(
          Effect.gen(function* () {
            const run = runs.get(session.id);
            if (run === undefined) return yield* begin(session, prompt);
            if (run.cancelling) run.waiting.push(prompt);
            else yield* steer(session, run, prompt);
            return null;
          }),
        ),
      stop: (session: Session) =>
        locked(session.id)(
          Effect.gen(function* () {
            const run = runs.get(session.id);
            if (run === undefined || run.cancelling) return;
            run.cancelling = true;
            yield* inBackground(
              Deferred.await(run.native).pipe(
                Effect.flatMap(drivers[session.harness].cancel),
                Effect.ignore,
              ),
            );
          }),
        ),
      questions: (id: string) =>
        SubscriptionRef.changes(asked).pipe(
          Stream.map((now) => now.get(id) ?? []),
          Stream.changesWith(sameIds),
        ),
    };
  });

export type Turns = Effect.Success<ReturnType<typeof openTurns>>;
