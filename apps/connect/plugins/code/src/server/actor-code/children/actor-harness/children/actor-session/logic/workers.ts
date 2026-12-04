import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import type { Session } from '../../../../../../../contract/index.ts';
import {
  type Driver,
  Harnesses,
  type Out,
  type Turn as Run,
} from '../../../../../../services/harnesses/contract/index.ts';
import {
  Store,
  type StoreService,
} from '../../../../../capabilities/store/contract/index.ts';
import {
  Turns,
  type TurnsService,
} from '../../../../../capabilities/turns/contract/index.ts';
import {
  type Prompt,
  recordOf,
  runOf,
} from '../../../../../logic/shared/index.ts';
import type { SessionShape } from './shared/index.ts';

const NEVER_STARTED = 'It stopped before it started.';

interface Reading {
  readonly store: StoreService;
  readonly turns: TurnsService;
  readonly session: Session;
  readonly steer: Prompt | null;
  started: boolean;
}

const keep = (reading: Reading, out: Out) => {
  const { store, turns, session, steer } = reading;
  return store.inTurn(session.id)(
    Effect.gen(function* () {
      if (!store.isNew(out)) return;
      if (steer !== null && out._tag === 'Started') {
        yield* turns.steerTaken(session.id);
        yield* store.append(session.id, 'code', recordOf(steer));
      }
      const first =
        steer === null && out._tag === 'Started' && !reading.started;
      if (first && session.native !== out.id)
        yield* store.update(session.id, { native: out.id });
      yield* store.append(session.id, session.harness, out);
      if (first) {
        reading.started = true;
        yield* turns.started(session.id, out.id);
      }
      if (out._tag === 'Steered') yield* turns.steerTaken(session.id);
      if (out._tag === 'Ended') yield* turns.ended(session.id, out.status);
    }),
  );
};

const firstOf = (
  store: StoreService,
  driver: Driver,
  session: Session,
  run: Run,
): Stream.Stream<Out, string> => {
  if (session.native !== null) return driver.send(session.native, run, 'queue');
  const from = session.forkedFrom;
  if (from === null) return driver.create(run);
  const fork = driver.fork;
  if (fork === null)
    return Stream.fail('This harness cannot start from a Fork.');
  return Stream.unwrap(
    store.forkPoint(session, from.record).pipe(
      Effect.map((point) => fork(point, run)),
      Effect.mapError(({ why }) => why),
    ),
  );
};

const opened = Effect.gen(function* () {
  return {
    store: yield* Store,
    turns: yield* Turns,
    drivers: (yield* Harnesses).drivers,
  };
});

export const workers: WorkersOf<typeof SessionShape> = {
  turn: {
    each: ({ props }) => (props.record === null ? [] : [props.record]),
    run: (self) =>
      Effect.gen(function* () {
        const { store, turns, drivers } = yield* opened;
        const { model, props } = yield* self.get;
        const session = yield* store.session(model.session);
        if (session === null) {
          yield* turns.refused(model.session, NEVER_STARTED);
          return yield* turns.turnRead(model.session);
        }
        const reading: Reading = {
          store,
          turns,
          session,
          steer: null,
          started: false,
        };
        const read = yield* Effect.result(
          Stream.runForEach(
            firstOf(
              store,
              drivers[session.harness],
              session,
              runOf(session, props.prompt),
            ),
            (out) => keep(reading, out),
          ),
        );
        if (read._tag === 'Failure') {
          yield* turns.ended(session.id, 'failed');
          if (!reading.started) yield* turns.refused(session.id, read.failure);
          yield* store.append(session.id, 'code', {
            type: 'error',
            message: read.failure,
          });
        } else if (!reading.started)
          yield* turns.refused(session.id, NEVER_STARTED);
        yield* turns.turnRead(session.id);
      }),
  },
  steers: {
    each: ({ props }) =>
      props.native === null || props.record === null
        ? []
        : props.steers.map((_, at) => `${props.record}/${at}`),
    run: (self, key) =>
      Effect.gen(function* () {
        const { store, turns, drivers } = yield* opened;
        const { model, props } = yield* self.get;
        const steer = props.steers[Number(key.slice(key.lastIndexOf('/') + 1))];
        const session = yield* store.session(model.session);
        if (steer !== undefined && session !== null && props.native !== null) {
          const reading: Reading = {
            store,
            turns,
            session,
            steer,
            started: false,
          };
          const read = yield* Effect.result(
            Stream.runForEach(
              drivers[session.harness].send(
                props.native,
                runOf(session, steer),
                'steer',
              ),
              (out) => keep(reading, out),
            ),
          );
          if (read._tag === 'Failure')
            yield* Effect.logWarning('a steer failed', read.failure);
        }
        yield* turns.steerRead(model.session);
      }),
  },
  questions: {
    each: ({ props }) => (props.native === null ? [] : [props.native]),
    run: (self, native) =>
      Effect.gen(function* () {
        const { store, turns, drivers } = yield* opened;
        const { model } = yield* self.get;
        yield* Stream.runForEach(
          drivers[model.harness].questions(native),
          (ids) =>
            Effect.gen(function* () {
              yield* turns.asked(model.session, ids);
              const needsYou = ids.length > 0;
              const now = yield* store.session(model.session);
              if (now !== null && now.needsYou !== needsYou)
                yield* store.update(model.session, { needsYou });
            }),
        );
      }),
  },
  cancel: {
    each: ({ props }) =>
      props.cancelling && props.native !== null ? [props.native] : [],
    run: (self, native) =>
      Effect.gen(function* () {
        const { drivers } = yield* opened;
        const { model } = yield* self.get;
        yield* Effect.ignore(drivers[model.harness].cancel(native));
      }),
  },
};
