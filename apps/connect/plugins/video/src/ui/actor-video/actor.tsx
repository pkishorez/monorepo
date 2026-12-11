import { Effect, Stream } from 'effect';
import { View } from '@kestack/kabuki/react';
import { Plugin } from '@kestack/connect-plugin/ui';
import { VideoPlugin } from '../../plugin.ts';
import { Address } from '../services/address/contract/index.ts';
import { Offline } from '../services/offline/contract/index.ts';
import { init, updates, VideosOn, VideoShape, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

const client = Plugin.client(VideoPlugin);

const unreachable = 'Couldn’t reach this video’s Computer.';

export const Video = VideoShape.build({
  init,
  on: updates,
  workers,
  data: {
    videos: VideosOn.follow(({ props }) => ({ computer: props.computer.id })),
    asked: {
      read: ({ set }) =>
        Effect.flatMap(Address, (address) =>
          Stream.runForEach(address.asked, set),
        ),
    },
    copies: {
      args: ({ props }) => ({ computer: props.computer.id }),
      read: ({ args, set }) =>
        Effect.flatMap(Offline, (offline) =>
          Stream.runForEach(offline.copies(args.computer), set),
        ),
    },
    transcript: {
      args: ({ model, props }) => ({
        computer: props.computer.id,
        id: model.watching ? (model.playing ?? '') : '',
        version: model.version,
        stamp: model.stamp,
      }),
      read: ({ args, set }) =>
        args.id === ''
          ? set(null)
          : client
              .on(args.computer)
              .video_transcript({
                id: args.id,
                ...(args.version === 'original' ? { version: 'original' } : {}),
              })
              .pipe(
                Effect.orElseSucceed(() => ({
                  id: args.id,
                  version: args.version,
                  ready: false,
                  why: unreachable,
                  language: null,
                  lines: [],
                })),
                Effect.flatMap(set),
              ),
    },
    summary: {
      args: ({ model, props }) => ({
        computer: props.computer.id,
        id: model.watching ? (model.playing ?? '') : '',
        stamp: model.stamp,
      }),
      read: ({ args, set }) =>
        args.id === ''
          ? set(null)
          : client
              .on(args.computer)
              .video_summary({ id: args.id })
              .pipe(
                Effect.orElseSucceed(() => ({
                  id: args.id,
                  ready: false,
                  why: unreachable,
                  overview: '',
                  points: [],
                  chapters: [],
                })),
                Effect.flatMap(set),
              ),
    },
  },
});

export const VideoView = View.make(Video, (self) => <Body {...self} />);
