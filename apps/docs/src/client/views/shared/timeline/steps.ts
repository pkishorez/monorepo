import { useSyncExternalStore } from 'react';
import { startRecorder } from '@kestack/devtools-kabuki/devtools';
import type { Recorded, Recorder } from '@kestack/devtools-kabuki/devtools';
import type { AppRuntime } from '@kestack/kabuki/app/types';

const versionOf = (recorder: Recorder) =>
  `${recorder.line}:${recorder.entries[0]?.id ?? ''}:${recorder.head ?? ''}:${recorder.seeking ?? ''}`;

export const useRecorder = (app: AppRuntime): Recorder => {
  const recorder = startRecorder(app);
  const version = () => versionOf(recorder);
  useSyncExternalStore(recorder.subscribe, version, version);
  return recorder;
};

export const lineOf = (app: AppRuntime): ReadonlyArray<Recorded> =>
  app.runtime === null ? [] : startRecorder(app).entries;

export const stepOf = (app: AppRuntime): number => {
  const line = lineOf(app);
  const { seeking } = startRecorder(app);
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
  const recorder = startRecorder(app);
  if (step >= line.length) recorder.toHead();
  else recorder.seek(entryOf(line, step));
};

export const carryOn = (app: AppRuntime, step: number) =>
  startRecorder(app).fork(entryOf(lineOf(app), step));
