import { View } from '@kestack/kabuki/react';
import { listScenes, play, startOver, watchMoves } from './effects.ts';
import { ScenesShape } from './shape.ts';
import { Body } from './view/index.ts';

export const Scenes = ScenesShape.build({
  init: () => ({
    model: { scenes: [], failures: {}, problem: null },
    state: { _tag: 'Fresh' },
  }),
  on: {
    Listed: ({ scenes }) => ({ model: { scenes } }),
    Unanswered: ({ problem }) => ({ model: { problem } }),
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
        StartedOver: () => ({
          model: { problem: null },
          command: startOver({}),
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
        StartedOver: (_, { state }) => ({
          state: { _tag: 'Playing', id: state.id },
          model: { problem: null },
          command: play({ id: state.id }),
        }),
        MovedOn: (_, { state }) => ({
          state: { _tag: 'MovedOn', id: state.id },
        }),
      },
      workers: { moves: { run: watchMoves } },
    },
    MovedOn: {
      on: {
        Played: ({ id }) => ({
          state: { _tag: 'Playing', id },
          model: { problem: null },
          command: play({ id }),
        }),
        StartedOver: (_, { state }) => ({
          state: { _tag: 'Playing', id: state.id },
          model: { problem: null },
          command: play({ id: state.id }),
        }),
      },
    },
  },
});

export const ScenesView = View.make(Scenes, (self) => <Body {...self} />);
