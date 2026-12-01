import { Schema } from 'effect';
import { eq } from '@tanstack/db';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/std-toolkit/replica';
import {
  OneVideo,
  VideoReplica,
} from '../../../../../../logic/shared/index.ts';

export const LogLines = Replica.read('LogLines', {
  uses: [VideoReplica],
  args: OneVideo,
  query:
    ({ key, id }) =>
    (q) =>
      q
        .from({ line: VideoReplica.at(key).log })
        .where(({ line }) => eq(line.video, id))
        .orderBy(({ line }) => line.at, 'asc'),
});

export const VideoLogShape = Actor.define('VideoLog', {
  description:
    'The live log of one video while it is made, as this device saved it, following its end unless it is scrolled back.',
  requires: [VideoReplica],
  input: OneVideo,
  model: {
    key: Schema.String,
    id: Schema.String,
    following: Schema.Boolean,
  },
  data: { lines: LogLines.result },
  message: {
    FollowChanged: Schema.Struct({ following: Schema.Boolean }).annotate({
      description:
        'Follow the end of the log as lines arrive, or stop following to read back ("Latest" follows again)',
    }),
  },
});
