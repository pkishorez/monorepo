import { Flow } from '@kestack/kabuki/fake';
import {
  adds,
  addsMilk,
  addsWhileAway,
  comesBack,
  comesBackFull,
  deletesAndUndoes,
  deletesWhileAway,
  goesAway,
  opensTodos,
  opensWhy,
  ticks,
  ticksWhileAway,
  triesAgain,
} from './steps.ts';

export const flows = {
  todos: Flow.group('Todos', {
    online: Flow.make('Adds two, ticks one, and takes back a delete', [
      opensTodos,
      addsMilk,
      adds('Call Ada', { isFirst: false }),
      ticks('Buy milk'),
      deletesAndUndoes('Buy milk'),
    ]),
    offline: Flow.make('Adds, ticks and deletes while offline', [
      opensTodos,
      addsMilk,
      adds('Call Ada', { isFirst: false }),
      goesAway,
      addsWhileAway('Water the plants'),
      ticksWhileAway('Buy milk'),
      deletesWhileAway('Call Ada'),
      comesBack,
    ]),
    'not-saved': Flow.make('Its disk is full, and then has room', [
      opensTodos,
      addsMilk,
      goesAway,
      addsWhileAway('Call Ada'),
      comesBackFull('Call Ada'),
      opensWhy('Call Ada'),
      triesAgain('Call Ada'),
    ]),
  }),
};
