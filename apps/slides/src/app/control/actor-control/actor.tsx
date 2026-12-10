import { View } from '@kestack/kabuki/react';
import {
  currentSlide,
  liveId,
  selectedWindow,
  summary,
  unwatchedSources,
  watchedSources,
} from './logic/shared/index.ts';
import {
  ControlShape,
  init,
  playingUpdates,
  playingWorkers,
  setupUpdates,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Control = ControlShape.build({
  init,
  on: updates,
  workers,
  states: {
    Setup: { on: setupUpdates },
    Playing: { on: playingUpdates, workers: playingWorkers },
  },
});

export const ControlView = View.make(Control, (self) => (
  <Body
    {...self}
    live={liveId(self)}
    current={currentSlide(self)}
    summary={summary(self)}
    unwatched={unwatchedSources(self)}
    watchedList={watchedSources(self)}
    framing={selectedWindow(self)}
  />
));
