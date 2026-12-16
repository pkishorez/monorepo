import type { UpdatesOf } from '@kestack/kabuki/types';
import { reload, remember, toConnect } from './commands.js';
import {
  brokenOf,
  everyOf,
  type PageShape,
  type Shows,
} from './shared/index.js';

export const initOf =
  ({ title, shows }: { readonly title: string; readonly shows: Shows }) =>
  () => ({
    model: {
      title,
      shows,
      device: 'device' as const,
      picked: null,
      session: null,
      reach: { _tag: 'Answers' as const },
      waited: false,
      watched: [],
      drawer: { open: false, tab: 'computers' as const },
      reloading: false,
      refused: [],
      chatAsked: 0,
    },
    state: { _tag: 'Opening' as const },
  });

export const updates: UpdatesOf<typeof PageShape> = {
  ChatAsked: (_, { model }) => ({ model: { chatAsked: model.chatAsked + 1 } }),
  DrawerOpened: ({ tab }) => ({ model: { drawer: { open: true, tab } } }),
  DrawerClosed: (_, { model }) => ({
    model: { drawer: { ...model.drawer, open: false } },
  }),
  Picked: ({ computer }, data) =>
    everyOf(data).some(({ id }) => id === computer)
      ? {
          model: {
            picked: computer,
            drawer: { ...data.model.drawer, open: false },
            refused: [],
          },
          command: remember({ computer }),
        }
      : {},
  ReloadAsked: ({ computer }, data) => {
    const broken = brokenOf(data)
      .map(({ id }) => id)
      .filter((id) => computer === null || id === computer);
    return broken.length === 0 || data.model.reloading
      ? {}
      : {
          model: { reloading: true, refused: [] },
          command: reload({ computers: broken }),
        };
  },
  ReloadEnded: ({ refused }) => ({ model: { reloading: false, refused } }),
  ConnectAsked: () => ({ command: toConnect({}) }),
  DeviceKnown: ({ device }) => ({ model: { device } }),
  Heard: ({ session }) => ({ model: { session } }),
  ReachChanged: ({ reach }) => ({ model: { reach } }),
  Waited: () => ({ model: { waited: true } }),
  Settled: ({ computer }) => ({ model: { picked: computer } }),
  Watched: ({ computers }) => ({ model: { watched: computers } }),
  Turned: ({ to }) => ({ state: { _tag: to } }),
};
