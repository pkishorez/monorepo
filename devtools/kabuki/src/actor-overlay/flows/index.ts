import { Flow } from '@kestack/kabuki/fake';
import {
  addsSteps,
  beginsNew,
  breaksOnTheWay,
  bringsBack,
  goesBackOne,
  goesBackToFlows,
  goesBackToSteps,
  goesToLast,
  leavesToFlows,
  opensChanged,
  opensNotes,
  playsAnother,
  playsChanged,
  playsIt,
  playsOwn,
  putsAway,
  readsWhatFailed,
  runsAll,
  runsGroup,
  ticksItOff,
} from './steps.ts';

export const flows = {
  changed: Flow.group('What an agent changed', {
    checks: Flow.make('Plays a changed one, and ticks it off', [
      opensChanged,
      playsChanged,
      goesToLast,
      leavesToFlows,
      ticksItOff,
    ]),
    failed: Flow.make('Sees which one failed when the agent played it', [
      opensChanged,
      readsWhatFailed,
    ]),
  }),
  playing: Flow.group('Picking and playing', {
    watches: Flow.make('Plays one, back a step and on to its end', [
      opensNotes,
      playsIt,
      goesBackOne,
      goesToLast,
      leavesToFlows,
      playsAnother,
    ]),
    runs: Flow.make('Hides the flows and shows them, and runs them all', [
      opensNotes,
      putsAway,
      bringsBack,
      runsAll,
    ]),
    own: Flow.make('Puts one of their own together, and plays it', [
      opensNotes,
      beginsNew,
      addsSteps,
      playsOwn,
      goesBackToSteps,
      goesBackToFlows,
    ]),
  }),
  trouble: Flow.group('Trouble', {
    one: Flow.make('One stops on the way, and says why', [
      opensNotes,
      breaksOnTheWay,
    ]),
    group: Flow.make('A group has one that fails', [opensNotes, runsGroup]),
  }),
};
