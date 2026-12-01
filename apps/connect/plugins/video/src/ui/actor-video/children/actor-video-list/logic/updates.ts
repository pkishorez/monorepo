import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { Router } from '@kestack/kabuki/routing';
import { atOf, PluginUi } from '@kestack/connect/plugin/ui';
import { VideoPlugin } from '@kestack/connect-plugin-video/api';
import { canAdd, type VideoListShape } from './shared/index.ts';

export const init: InitOf<typeof VideoListShape> = () => ({
  model: { adding: false, replacing: false },
});

const videoRoute = (key: string, id: string) =>
  PluginUi.route(VideoPlugin, { _tag: 'Video', ...atOf(key), id });

export const updates: UpdatesOf<typeof VideoListShape> = {
  Picked: ({ key, id, replace }, { model }) => {
    const route = videoRoute(key, id);
    return {
      model: { adding: false, replacing: false },
      command:
        replace || (model.adding && model.replacing)
          ? Router.replace(route)
          : Router.push(route),
    };
  },
  NewVideoOpened: ({ replace }, data) =>
    canAdd(data) ? { model: { adding: true, replacing: replace } } : {},
  NewVideoClosed: () => ({ model: { adding: false, replacing: false } }),
  UpAsked: () => ({ command: PluginUi.home() }),
  StatusAsked: ({ computer, instance }) => ({
    command: PluginUi.status(VideoPlugin, { computer, name: instance }),
  }),
};
