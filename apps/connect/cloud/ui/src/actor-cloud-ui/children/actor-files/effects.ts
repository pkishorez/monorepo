import { Data, Effect, Schedule, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { askedFile, WantedFiles } from '../../../replica/index.ts';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { Downloads } from '../../../services/downloads/contract/index.ts';
import {
  downloadName,
  downloadPrefix,
  filesWanted,
} from '../../shared/index.ts';
import type { FilesShape } from './shape.ts';
import { fetches, forgets } from './shared/index.ts';

type Self = SelfOf<typeof FilesShape>;

const BEFORE_ANOTHER_TRY = '5 seconds';

export const watchDownloads = (self: Self) =>
  Effect.gen(function* () {
    const { props } = yield* self.get;
    const { list } = yield* Downloads;
    const prefix = downloadPrefix(props.account.id);
    yield* Stream.runForEach(list, (all) =>
      self.send({
        _tag: 'Listed',
        downloads: all.filter(({ id }) => id.startsWith(prefix)),
      }),
    );
  }).pipe(
    Effect.catchCause((cause) =>
      Effect.andThen(
        Effect.logWarning(cause),
        Effect.sleep(BEFORE_ANOTHER_TRY),
      ),
    ),
    Effect.forever,
  );

export const fetchFile = (self: Self, key: string) =>
  Effect.gen(function* () {
    const now = yield* self.get;
    const found = fetches(now).find((one) => one.key === key);
    if (found === undefined) return;
    const { name, url, file } = found;
    const asked = yield* askedFile(now.props.account.id, file.id);
    if (asked === undefined || asked.forgotten === true) return;
    const why = yield* Effect.flatMap(Downloads, ({ start }) =>
      start({ id: name, url, title: file.title }),
    ).pipe(
      Effect.match({
        onSuccess: () => null,
        onFailure: ({ message }) => message,
      }),
      Effect.catchDefect((defect) => Effect.succeed(String(defect))),
    );
    yield* self.send({ _tag: 'Asked', file: file.id, url, why });
  });

export const removeFile = (self: Self, key: string) =>
  Effect.gen(function* () {
    const now = yield* self.get;
    const found = forgets(now).find((one) => one.key === key);
    if (found === undefined) return;
    const account = now.props.account.id;
    const { id } = found.file;
    yield* (yield* Downloads).remove(downloadName(account, id));
    const asked = yield* askedFile(account, id);
    if (asked?.forgotten === true)
      yield* WantedFiles.effect.remove({ account }, [id]);
  }).pipe(
    Effect.retry(Schedule.spaced(BEFORE_ANOTHER_TRY)),
    Effect.ignoreCause({ log: true }),
  );

class AppStillYours extends Data.TaggedError('AppStillYours')<{}> {}

export const forgetAppFiles = (self: Self, app: string) =>
  Effect.gen(function* () {
    const { yours } = yield* (yield* Cloud).releases;
    if (Object.hasOwn(yours.apps, app)) return yield* new AppStillYours();
    const now = yield* self.get;
    yield* WantedFiles.effect.upsert(
      { account: now.props.account.id },
      filesWanted(now)
        .filter((file) => file.app === app)
        .map((file) => ({ ...file, forgotten: true })),
    );
  }).pipe(
    Effect.retry(Schedule.spaced(BEFORE_ANOTHER_TRY)),
    Effect.ignoreCause({ log: true }),
  );
