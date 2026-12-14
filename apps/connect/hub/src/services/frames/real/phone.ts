import { Effect, Stream } from 'effect';
import { HostRefused, PhoneRpc } from '@kestack/connect-host-contract';
import type { Hosting } from './host.ts';

export const phoneHandlers = ({ phone, board, at }: Hosting) =>
  PhoneRpc.toLayer({
    Phone: () =>
      Stream.zipLatestAll(phone.state(at), board.shownAt(at)).pipe(
        Stream.map(([state, shown]) => ({
          offers: state.offers,
          downloads: state.downloads,
          links: shown.links,
        })),
      ),
    Feel: ({ touch }) => phone.feel(touch),
    Notify: ({ title, body }) => phone.notify(at, { title, body }),
    Download: (input) => phone.download(at, input),
    ReadDownload: (input) => phone.readDownload(at, input),
    RemoveDownload: ({ id }) => phone.removeDownload(at, id),
    OpenLink: ({ url }) => phone.openLink(at, url),
    SaveFile: (file) => phone.saveFile(at, file),
    TakeLink: ({ id }) =>
      Effect.gen(function* () {
        const { links } = yield* board.shownNow(at);
        if (!links.some((link) => link.id === id))
          return yield* new HostRefused({
            why: 'This link was not given to this app',
          });
        yield* board.emit(at, { _tag: 'LinkTaken', id });
      }),
  });
