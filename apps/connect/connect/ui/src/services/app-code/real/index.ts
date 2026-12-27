import { Effect, Layer, Option, Stream } from 'effect';
import { Downloads } from '@kestack/plugin-downloads';
import type { Download, DownloadsError } from '@kestack/plugin-downloads';
import { AppCode, AppCodeUnreachable } from '../contract/index.ts';

const PATIENCE = '60 seconds';

const hasEnded = ({ status }: Download) =>
  status._tag === 'Done' || status._tag === 'Failed';

const unreachable = ({ why }: Pick<DownloadsError, 'why'>) =>
  new AppCodeUnreachable({ message: why });

export const keptAppCodeLayer = Layer.effect(AppCode)(
  Effect.map(Downloads, (downloads) => {
    const download = (
      id: string,
      title: string,
      ui: { readonly url: string; readonly sha256: string },
    ) =>
      Effect.gen(function* () {
        yield* downloads.start({ id, title, ...ui });
        const ended = yield* downloads.list.pipe(
          Stream.map((list) => list.find((one) => one.id === id)),
          Stream.filter((one) => one !== undefined && hasEnded(one)),
          Stream.runHead,
        );
        const status = Option.getOrUndefined(ended)?.status;
        if (status?._tag === 'Failed') return yield* Effect.fail(status);
        return yield* downloads.file(id);
      });

    const dropOlder = (code: string, newest: string) =>
      Effect.gen(function* () {
        const list = yield* Stream.runHead(downloads.list);
        yield* Effect.forEach(
          Option.getOrElse(list, () => []).filter(
            ({ id }) => id.startsWith(code) && id !== newest,
          ),
          ({ id }) => downloads.remove(id),
          { discard: true },
        );
      });

    return {
      get: ({ folder, name, ui }) => {
        const code = `${folder}/code/`;
        const newest = `${code}${ui.sha256}`;
        return downloads.file(newest).pipe(
          Effect.catch(() => download(newest, name, ui)),
          Effect.tap(() => Effect.ignore(dropOlder(code, newest))),
          Effect.mapError(unreachable),
          Effect.timeoutOrElse({
            duration: PATIENCE,
            orElse: () =>
              Effect.fail(unreachable({ why: `No answer in ${PATIENCE}` })),
          }),
        );
      },
    };
  }),
);
