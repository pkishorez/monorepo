import { Effect, Stream } from 'effect';
import { View } from '@kestack/kabuki/react';
import { Plugin } from '@kestack/connect-plugin/ui';
import { Address } from '../services/address/contract/index.ts';
import { Offline } from '../services/offline/contract/index.ts';
import { init, keptPick, updates, videos, VideoShape } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Video = VideoShape.build({
  init,
  on: updates,
  data: {
    computers: {
      read: ({ set }) => Stream.runForEach(Plugin.computers, set),
    },
    everywhere: {
      read: ({ set }) =>
        Stream.runForEach(videos.everywhere.watch(), (seen) =>
          set(Object.fromEntries(seen)),
        ),
    },
    remembered: {
      read: ({ set }) => Effect.flatMap(Effect.sync(keptPick), set),
    },
    asked: {
      read: ({ set }) =>
        Effect.flatMap(Address, (address) =>
          Stream.runForEach(address.asked, set),
        ),
    },
    copies: {
      read: ({ set }) =>
        Effect.flatMap(Offline, (offline) =>
          Stream.runForEach(offline.copies, set),
        ),
    },
  },
});

export const VideoView = View.make(Video, (self) => <Body {...self} />);
