import { Schema } from 'effect';
import type { InitialQueryBuilder } from '@tanstack/db';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Origins, PluginLinks } from '@kestack/connect-plugin/ui';
import { Replica } from '@kestack/std-toolkit/replica';
import {
  Instance,
  OneVideo,
  VideoReplica,
} from '../../../../logic/shared/index.ts';

type Collections = ReturnType<typeof VideoReplica.at>;

const videosOn = (q: InitialQueryBuilder, key: string, at: number) => {
  const alias = `video${at}` as 'video';
  return q
    .from({ [alias]: VideoReplica.at(key).videos } as {
      video: Collections['videos'];
    })
    .select((row) => ({ ...row[alias], key }));
};

const setupOn = (q: InitialQueryBuilder, key: string, at: number) => {
  const alias = `step${at}` as 'step';
  return q
    .from({ [alias]: VideoReplica.at(key).setup } as {
      step: Collections['setup'];
    })
    .select((row) => ({ ...row[alias], key }));
};

const NONE = 'reads the videos of one video Instance or more';

export const ListedVideos = Replica.read('ListedVideos', {
  uses: [VideoReplica],
  args: Schema.Struct({ keys: Schema.Array(Schema.String) }),
  query:
    ({ keys }) =>
    (q) => {
      const [first, ...others] = keys;
      if (first === undefined) throw new Error(`ListedVideos ${NONE}`);
      return q.unionAll(
        videosOn(q, first, 0),
        ...others.map((key, at) => videosOn(q, key, at + 1)),
      );
    },
});

export const ListedSetups = Replica.read('ListedSetups', {
  uses: [VideoReplica],
  args: Schema.Struct({ keys: Schema.Array(Schema.String) }),
  query:
    ({ keys }) =>
    (q) => {
      const [first, ...others] = keys;
      if (first === undefined) throw new Error(`ListedSetups ${NONE}`);
      return q.unionAll(
        setupOn(q, first, 0),
        ...others.map((key, at) => setupOn(q, key, at + 1)),
      );
    },
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const VideoListShape = Actor.define('VideoList', {
  description:
    'Every video on every Computer that runs the video Plugin, newest first, one group per Computer as this device saved them, each a link to its page; each Instance’s Setup while it is not ready, and a new video added from a YouTube link.',
  requires: [VideoReplica, PluginLinks, Navigation],
  props: Schema.Struct({
    instances: Schema.Array(Instance),
    origins: Origins,
    savedAt: Schema.NullOr(Schema.Finite),
    heard: Schema.Boolean,
    online: Schema.Boolean,
    current: Schema.NullOr(OneVideo),
  }),
  model: { adding: Schema.Boolean },
  data: { videos: ListedVideos.result, setups: ListedSetups.result },
  message: {
    Picked: OneVideo,
    FirstFound: OneVideo,
    NewVideoOpened: asked(
      {},
      'Open the New video sheet, to shorten a video from a YouTube link. Refused while no Instance can take one',
    ),
    NewVideoClosed: {},
    StatusAsked: asked(
      { computer: Schema.String, instance: Schema.String },
      'Open the Status Page of one video Instance, to see why it isn’t running',
    ),
  },
});
