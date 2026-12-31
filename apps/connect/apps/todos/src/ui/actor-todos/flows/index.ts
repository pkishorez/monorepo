import { Flow } from '@kestack/kabuki/fake';
import {
  adds,
  addsMilk,
  comesBack,
  deletesAndUndoes,
  goesAway,
  opensTodos,
  ticks,
} from './steps.ts';

export const flows = {
  todos: Flow.group('Todos', {
    'adds-two-and-ticks-one': Flow.make('Adds two, and ticks one', [
      opensTodos,
      addsMilk,
      adds('Call Ada', { isFirst: false }),
      ticks('Buy milk'),
    ]),
    'takes-back-a-delete': Flow.make('Deletes one, and takes it back', [
      opensTodos,
      addsMilk,
      deletesAndUndoes('Buy milk'),
    ]),
    'computers-away': Flow.make('The Computers go away, and one comes back', [
      opensTodos,
      addsMilk,
      goesAway,
      comesBack,
    ]),
  }),
};
