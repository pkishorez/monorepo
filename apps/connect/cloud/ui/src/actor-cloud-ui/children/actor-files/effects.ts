import { Effect, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { Downloads } from '../../../services/downloads/contract/index.ts';
import { downloadPrefix } from '../../shared/index.ts';
import type { FilesShape } from './shape.ts';
import { fetches } from './shared/index.ts';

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
    const found = fetches(yield* self.get).find((one) => one.key === key);
    if (found === undefined) return;
    const { name, url, file } = found;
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

export const removeFile = (_: Self, name: string) =>
  Effect.flatMap(Downloads, ({ remove }) => remove(name)).pipe(
    Effect.ignoreCause({ log: true }),
  );
