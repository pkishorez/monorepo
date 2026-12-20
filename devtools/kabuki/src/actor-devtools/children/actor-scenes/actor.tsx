import { View } from '@kestack/kabuki/react';
import { listScenes, play } from './effects.ts';
import { ScenesShape } from './shape.ts';
import { Body } from './view/index.ts';

export const Scenes = ScenesShape.build({
  init: () => ({
    model: { scenes: null, failures: {}, problem: null },
    state: { _tag: 'Fresh' },
  }),
  on: {
    Listed: ({ scenes }) => ({ model: { scenes } }),
  },
  workers: {
    scenes: { while: ({ props }) => props.awake, run: listScenes },
  },
  states: {
    Fresh: {
      on: {
        Played: ({ id }) => ({
          state: { _tag: 'Playing', id },
          model: { problem: null },
          command: play({ id }),
        }),
      },
    },
    Playing: {
      on: {
        Reported: ({ report: { id, failure } }, { model }) => ({
          state: { _tag: 'At', id },
          model: {
            failures: {
              ...Object.fromEntries(
                Object.entries(model.failures).filter(([one]) => one !== id),
              ),
              ...(failure === null ? {} : { [id]: failure.reason }),
            },
          },
        }),
        Refused: ({ problem }) => ({
          state: { _tag: 'Fresh' },
          model: { problem },
        }),
      },
    },
    At: {
      on: {
        Played: ({ id }) => ({
          state: { _tag: 'Playing', id },
          model: { problem: null },
          command: play({ id }),
        }),
      },
    },
  },
});

export const ScenesView = View.make(Scenes, (self) => <Body {...self} />);
