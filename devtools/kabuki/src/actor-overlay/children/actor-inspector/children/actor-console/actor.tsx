import { View } from '@kestack/kabuki/react';
import { evaluate } from './effects.ts';
import { ConsoleShape } from './shape.ts';
import { Body } from './view/index.ts';

const KEPT = 100;

export const Console = ConsoleShape.build({
  init: () => ({ model: { runs: [] }, state: { _tag: 'Ready' } }),
  on: {
    Cleared: () => ({ model: { runs: [] } }),
  },
  states: {
    Ready: {
      on: {
        Ran: ({ code }) => ({
          state: { _tag: 'Running', code },
          command: evaluate({ code }),
        }),
      },
    },
    Running: {
      on: {
        Answered: ({ result }, { model, state }) => ({
          state: { _tag: 'Ready' },
          model: {
            runs: [...model.runs, { code: state.code, result }].slice(-KEPT),
          },
        }),
      },
    },
  },
});

export const ConsoleView = View.make(Console, (self) => <Body {...self} />);
