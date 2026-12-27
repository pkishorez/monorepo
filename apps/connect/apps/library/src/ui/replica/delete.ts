import { Schema } from 'effect';
import { Replica } from '@kestack/replica-toolkit';
import { stdRow } from '@kestack/replica-toolkit/std-toolkit';
import { Refused } from '../../server/rpc/library/contract/index.ts';
import { Picture, VideoNotes } from './details.ts';
import { Positions } from './device.ts';
import { app, Videos } from './videos.ts';

export const DeleteVideo = Replica.mutation('DeleteVideo', {
  requires: {
    videos: Videos,
    notes: VideoNotes,
    pictures: Picture,
    positions: Positions,
  },
  args: Schema.Struct({
    computerId: Schema.String,
    videoId: Schema.String,
  }),
  error: Refused,
  optimistic: ({ computerId, videoId }, { videos }) => {
    videos.at({ computerId }).update(videoId, (draft) => {
      draft.status = { _tag: 'Deleting' };
    });
  },
  run: ({ computerId, videoId }) =>
    app.ask(computerId, (server) => server.DeleteVideo({ videoId })),
  commit: (
    deleted,
    { computerId, videoId },
    { videos, notes, pictures, positions },
  ) => {
    videos.at({ computerId }).upsert([stdRow(deleted)]);
    notes.at({ computerId, videoId }).remove();
    positions.at({ computerId }).remove([videoId]);
    const { picture } = deleted.value;
    if (picture !== null) pictures.at({ computerId, path: picture }).remove();
  },
});
