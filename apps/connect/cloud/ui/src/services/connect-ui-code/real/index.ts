import { Effect, Layer, Option, Stream } from 'effect';
import { Downloads } from '@kestack/plugin-downloads';
import type { Download, DownloadsError } from '@kestack/plugin-downloads';
import { ConnectUiCode, ConnectUiCodeUnreachable } from '../contract/index.ts';

const PATIENCE = '60 seconds';

const hasEnded = ({ status }: Download) =>
  status._tag === 'Done' || status._tag === 'Failed';

const unreachable = ({ why }: Pick<DownloadsError, 'why'>) =>
  new ConnectUiCodeUnreachable({ message: why });

export const keptConnectUiCodeLayer = Layer.effect(ConnectUiCode)(
  Effect.map(Downloads, (downloads) => {
    const download = (id: string, url: string, sha256: string) =>
      Effect.gen(function* () {
        yield* downloads.start({ id, url, title: 'Connect', sha256 });
        const ended = yield* downloads.list.pipe(
          Stream.map((list) => list.find((one) => one.id === id)),
          Stream.changes,
          Stream.timeoutOrElse({
            duration: PATIENCE,
            orElse: () =>
              Stream.fail({ why: `Nothing arrived in ${PATIENCE}` }),
          }),
          Stream.filter((one) => one !== undefined && hasEnded(one)),
          Stream.runHead,
        );
        const status = Option.getOrUndefined(ended)?.status;
        if (status?._tag === 'Failed') return yield* Effect.fail(status);
        return yield* downloads.file(id);
      });

    const dropOlder = (screens: string, newest: string) =>
      Effect.gen(function* () {
        const list = yield* Stream.runHead(downloads.list);
        yield* Effect.forEach(
          Option.getOrElse(list, () => []).filter(
            ({ id }) => id.startsWith(screens) && id !== newest,
          ),
          ({ id }) => downloads.remove(id),
          { discard: true },
        );
      });

    return {
      get: ({ folder, url, sha256 }) => {
        const screens = `${folder}/connect-ui/`;
        const newest = `${screens}${sha256}`;
        return downloads.file(newest).pipe(
          Effect.catch(() => download(newest, url, sha256)),
          Effect.tap(() => Effect.ignore(dropOlder(screens, newest))),
          Effect.mapError(unreachable),
        );
      },
    };
  }),
);
