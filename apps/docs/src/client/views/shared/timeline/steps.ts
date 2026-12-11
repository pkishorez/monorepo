import { History } from '@kestack/kabuki';
import type { HistoryEntry } from '@kestack/kabuki/types';
import type { AppRuntime } from '@kestack/kabuki/react/types';

export const lineOf = (app: AppRuntime): ReadonlyArray<HistoryEntry> =>
  app.runtime === null ? [] : History.entries(app.history);

export const stepOf = (app: AppRuntime): number => {
  const line = lineOf(app);
  const { seeking } = app;
  return seeking === null
    ? line.length
    : seeking.entry === null
      ? 0
      : line.findIndex((entry) => entry.id === seeking.entry) + 1;
};

const entryOf = (line: ReadonlyArray<HistoryEntry>, step: number) =>
  step <= 0 ? null : line[step - 1]!.id;

export const showStep = (app: AppRuntime, step: number) => {
  const line = lineOf(app);
  if (step >= line.length) app.toHead();
  else app.seek(entryOf(line, step));
};

export const carryOn = (app: AppRuntime, step: number) =>
  app.fork(entryOf(lineOf(app), step));
