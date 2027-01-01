import { Flow } from '@kestack/kabuki/fake';
import {
  addsSteps,
  beginsNew,
  breaksOnTheWay,
  findsWhatFailed,
  goesBackToFlows,
  goesToNext,
  leavesToTicked,
  looksAtNext,
  opensChanged,
  opensNotes,
  opensOne,
  pausesIt,
  playsChanged,
  playsFromLast,
  playsIt,
  playsOwn,
  readsWhy,
  ticksItOff,
  watchesFirst,
} from './steps.ts';

export const flows = {
  changed: Flow.group('What an agent changed', {
    all: Flow.make('Watches all that changed, one after another', [
      opensChanged,
      playsChanged,
      watchesFirst,
      looksAtNext,
      leavesToTicked,
    ]),
    failed: Flow.make('Finds the one that failed, and ticks it off', [
      opensChanged,
      findsWhatFailed,
      ticksItOff,
    ]),
  }),
  playing: Flow.group('Picking and playing', {
    watches: Flow.make('Opens one, plays it, and goes on to the next', [
      opensNotes,
      opensOne,
      playsIt,
      pausesIt,
      playsFromLast,
      goesToNext,
    ]),
    own: Flow.make('Puts one of their own together, and plays it', [
      opensNotes,
      beginsNew,
      addsSteps,
      playsOwn,
      goesBackToFlows,
    ]),
  }),
  trouble: Flow.group('Trouble', {
    one: Flow.make('One stops on the way, and says why', [
      opensNotes,
      breaksOnTheWay,
      readsWhy,
    ]),
  }),
};
