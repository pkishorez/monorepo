import {
  HabitsShape,
  init,
  operations,
  readWhileOpening,
  whileOpen,
  whileOpening,
} from './logic/index.ts';

export const Habits = HabitsShape.build({
  init,
  operations,
  states: {
    Opening: { on: whileOpening, workers: readWhileOpening },
    Open: { on: whileOpen },
  },
});
