import { Clock, Effect, Stream } from 'effect';
import type { Builds } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { AppFiles } from '../../../../../services/app-files/contract/index.ts';
import { LocalApps } from '../../../../../services/local-apps/contract/index.ts';
import type { LocalAppShape } from './shape.ts';

type Self = SelfOf<typeof LocalAppShape>;

const PATIENCE = '5 minutes';

const NEVER_BUILT: Builds = {
  current: null,
  buildsWith: null,
  problem: null,
  history: [],
};

export const recover = (self: Self) =>
  Effect.gen(function* () {
    const { model, props } = yield* self.get;
    const builds = yield* (yield* AppFiles).builds(model.id);
    const isThere =
      builds.current !== null &&
      props.onDisk.includes(builds.current.serverSha256);
    yield* self.send({
      _tag: 'Recovered',
      now: yield* Clock.currentTimeMillis,
      builds: isThere ? builds : { ...builds, current: null },
    });
  }).pipe(
    Effect.catchCause((cause) =>
      Effect.andThen(
        Effect.logWarning('The builds kept could not be read', cause),
        Effect.flatMap(Clock.currentTimeMillis, (now) =>
          self.send({ _tag: 'Recovered', builds: NEVER_BUILT, now }),
        ),
      ),
    ),
  );

export const keep = (self: Self) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    yield* (yield* AppFiles).keepBuilds(model.id, model.builds);
  }).pipe(Effect.ignoreCause({ log: true }));

export const cameBackNow = (self: Self) =>
  Effect.flatMap(Clock.currentTimeMillis, (now) =>
    self.send({ _tag: 'CameBack', now }),
  );

const failed = (self: Self, why: string) =>
  Effect.flatMap(Clock.currentTimeMillis, (now) =>
    self.send({ _tag: 'BuildFailed', why, now }),
  );

export const build = (self: Self) =>
  Effect.gen(function* () {
    const { model, props } = yield* self.get;
    const into = yield* (yield* AppFiles).folderFor(model.id);
    const { folder } = props;
    yield* Stream.runForEach(
      (yield* LocalApps).build({ folder, into }),
      (said) => {
        switch (said._tag) {
          case 'Chosen':
            return self.send(said);
          case 'Built':
            return Effect.flatMap(Clock.currentTimeMillis, (now) =>
              self.send({ ...said, now }),
            );
          case 'Line':
            return self.send({ _tag: 'LineSaid', line: said.line });
        }
      },
    );
  }).pipe(
    Effect.timeoutOrElse({
      duration: PATIENCE,
      orElse: () => failed(self, `The build did not end in ${PATIENCE}`),
    }),
    Effect.catch(({ message }) => failed(self, message)),
    Effect.catchDefect((defect) => failed(self, String(defect))),
  );

export const operations = {
  reload: (self) =>
    Effect.flatMap(Clock.currentTimeMillis, (now) =>
      Effect.asVoid(self.send({ _tag: 'ReloadAsked', now })),
    ),
  stop: (self) => Effect.asVoid(self.send({ _tag: 'StopAsked' })),
  built: (self) =>
    Effect.map(
      self.until(({ state }) => state._tag === 'Resting'),
      ({ model }) => model.builds,
    ),
} satisfies OperationsOf<typeof LocalAppShape>;
