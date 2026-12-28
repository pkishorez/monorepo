import { Effect, Stream } from 'effect';
import type { Builds } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { AppFiles } from '../../../../../services/app-files/contract/index.ts';
import { AppFolders } from '../../../../../services/app-folders/contract/index.ts';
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
      builds: isThere ? builds : { ...builds, current: null },
    });
  }).pipe(
    Effect.catchCause((cause) =>
      Effect.andThen(
        Effect.logWarning('The builds kept could not be read', cause),
        self.send({ _tag: 'Recovered', builds: NEVER_BUILT }),
      ),
    ),
  );

export const keep = (self: Self) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    yield* (yield* AppFiles).keepBuilds(model.id, model.builds);
  }).pipe(Effect.ignoreCause({ log: true }));

export const build = (self: Self) =>
  Effect.gen(function* () {
    const { model, props } = yield* self.get;
    const into = yield* (yield* AppFiles).folderFor(model.id);
    const { folder } = props;
    yield* Stream.runForEach(
      (yield* AppFolders).build({ folder, into }),
      (said) => {
        switch (said._tag) {
          case 'Chosen':
          case 'Built':
            return self.send(said);
          case 'Line':
            return self.send({ _tag: 'LineSaid', line: said.line });
        }
      },
    );
  }).pipe(
    Effect.timeoutOrElse({
      duration: PATIENCE,
      orElse: () =>
        self.send({
          _tag: 'BuildFailed',
          why: `The build did not end in ${PATIENCE}`,
        }),
    }),
    Effect.catch(({ message }) =>
      self.send({ _tag: 'BuildFailed', why: message }),
    ),
    Effect.catchDefect((defect) =>
      self.send({ _tag: 'BuildFailed', why: String(defect) }),
    ),
  );

export const operations = {
  reload: (self) => Effect.asVoid(self.send({ _tag: 'ReloadAsked' })),
  stop: (self) => Effect.asVoid(self.send({ _tag: 'StopAsked' })),
} satisfies OperationsOf<typeof LocalAppShape>;
