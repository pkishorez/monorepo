import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { Router } from '@kestack/kabuki/routing';
import { PluginUi } from '@kestack/connect-plugin/ui';
import { VideoPlugin } from '@kestack/connect-plugin-video/api';
import { canAdd, videoRouteOf, type VideoListShape } from './shared/index.ts';

export const init: InitOf<typeof VideoListShape> = () => ({
  model: { adding: false },
});

export const updates: UpdatesOf<typeof VideoListShape> = {
  Picked: (video) => ({
    model: { adding: false },
    command: Router.push(videoRouteOf(video)),
  }),
  FirstFound: (video) => ({ command: Router.replace(videoRouteOf(video)) }),
  NewVideoOpened: (_, data) =>
    canAdd(data) ? { model: { adding: true } } : {},
  NewVideoClosed: () => ({ model: { adding: false } }),
  StatusAsked: ({ computer, instance }) => ({
    command: PluginUi.status(VideoPlugin, { computer, name: instance }),
  }),
};
