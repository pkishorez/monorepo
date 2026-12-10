import { Effect, Stream } from 'effect';
import { View } from '@kestack/kabuki/react';
import { Plugin } from '@kestack/connect-plugin/ui';
import { Address } from '../services/address/contract/index.ts';
import { Offline } from '../services/offline/contract/index.ts';
import { init, updates, VideosOn, VideoShape, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Video = VideoShape.build({
  init,
  on: updates,
  workers,
  data: {
    computers: Plugin.Computers.follow(() => ({})),
    picked: Plugin.Picked.follow(() => ({})),
    videos: VideosOn.follow(({ model }) => ({ computer: model.picked ?? '' })),
    asked: {
      read: ({ set }) =>
        Effect.flatMap(Address, (address) =>
          Stream.runForEach(address.asked, set),
        ),
    },
    copies: {
      args: ({ model }) => ({ computer: model.picked ?? '' }),
      read: ({ args, set }) =>
        Effect.flatMap(Offline, (offline) =>
          Stream.runForEach(offline.copies(args.computer), set),
        ),
    },
  },
});

export const VideoView = View.make(Video, (self) => <Body {...self} />);
