import { View } from '@kestack/kabuki/react';
import { hearActions, lookAgain, send } from './effects.ts';
import { InstanceShape } from './shape.ts';
import { Body } from './view/index.ts';

export const Instance = InstanceShape.build({
  init: () => ({ model: { looked: null, actions: null, problem: null } }),
  on: {
    Seen: ({ looked }) => ({ model: { looked } }),
    Listed: ({ address, actions }) => ({
      model: { actions: { address, list: actions } },
    }),
    Ran: ({ message }, { props }) => ({
      model: { problem: null },
      command: send({ to: props.address, message }),
    }),
    Refused: ({ problem }) => ({ model: { problem } }),
    Failed: ({ problem }) => ({ model: { problem } }),
  },
  workers: {
    look: {
      each: ({ props }) => [props.address],
      run: lookAgain,
    },
    actions: {
      each: ({ props }) => [props.address],
      run: hearActions,
    },
  },
});

export const InstanceView = View.make(Instance, (self) => <Body {...self} />);
