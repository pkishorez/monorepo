import { View } from '@kestack/kabuki/react';
import { KnownComputers } from '../../../../../replica/index.ts';
import { meetFirst, recall, remember, showFrame } from './effects.ts';
import { OpenAppShape } from './shape.ts';
import {
  appToRecall,
  firstOnline,
  frameKeys,
  isChoice,
} from './shared/index.ts';
import { Body } from './view/index.ts';

const shown = (computerId: string) =>
  ({ _tag: 'Shown', computerId, why: null }) as const;

export const OpenApp = OpenAppShape.build({
  init: () => ({ state: { _tag: 'Recalling' } }),
  data: {
    computers: KnownComputers.read(({ props }) => ({
      account: props.account.id,
    })),
  },
  on: {
    Went: ({ to }) => ({ emit: { _tag: 'Went', to } }),
    ComputerPicked: ({ computerId }) => ({
      state: shown(computerId),
      emit: { _tag: 'ChoiceEnded' },
    }),
    ChoiceAsked: () => ({ emit: { _tag: 'ChoiceAsked' } }),
    ChoiceEnded: () => ({ emit: { _tag: 'ChoiceEnded' } }),
  },
  states: {
    Recalling: {
      workers: { recall: { each: appToRecall, run: recall } },
      on: {
        Recalled: ({ computerId }, self) => ({
          state:
            computerId !== null && isChoice(self, computerId)
              ? shown(computerId)
              : { _tag: 'Waiting' },
        }),
      },
    },
    Waiting: {
      workers: { meetFirst: { each: firstOnline, run: meetFirst } },
      on: {
        ComputerMet: ({ computerId }) => ({
          state: shown(computerId),
        }),
      },
    },
    Shown: {
      workers: {
        frame: { each: frameKeys, run: showFrame },
        remember: { each: ({ state }) => [state.computerId], run: remember },
      },
      on: {
        FrameFailed: ({ why }, { state }) => ({ state: { ...state, why } }),
      },
    },
  },
});

export const OpenAppView = View.make(OpenApp, (self) => <Body {...self} />);
