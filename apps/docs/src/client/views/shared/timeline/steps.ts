import { useSyncExternalStore } from 'react';
import { recorderOf } from '@kestack/devtools-kabuki/devtools';
import type { Recorded, Recorder } from '@kestack/devtools-kabuki/devtools';
import type { AppRuntime } from '@kestack/kabuki/react/types';

const versionOf = (recorder: Recorder) =>
  `${recorder.line}:${recorder.entries[0]?.id ?? ''}:${recorder.head ?? ''}:${recorder.seeking ?? ''}`;

export const useRecorder = (app: AppRuntime): Recorder => {
  const recorder = recorderOf(app);
  const version = () => versionOf(recorder);
  useSyncExternalStore(recorder.subscribe, version, version);
  return recorder;
};

export const lineOf = (app: AppRuntime): ReadonlyArray<Recorded> =>
  app.runtime === null ? [] : recorderOf(app).entries;

export const stepOf = (app: AppRuntime): number => {
  const line = lineOf(app);
  const { seeking } = recorderOf(app);
  return seeking === null
    ? line.length
    : seeking === 'start'
      ? 0
      : line.findIndex((one) => one.id === seeking) + 1;
};

const entryOf = (line: ReadonlyArray<Recorded>, step: number) =>
  step <= 0 ? null : line[step - 1]!.id;

export const showStep = (app: AppRuntime, step: number) => {
  const line = lineOf(app);
  const recorder = recorderOf(app);
  if (step >= line.length) recorder.toHead();
  else recorder.seek(entryOf(line, step));
};

export const carryOn = (app: AppRuntime, step: number) =>
  recorderOf(app).fork(entryOf(lineOf(app), step));
