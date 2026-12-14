import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  Entry,
  InspectorShape,
  Step,
  Tick,
  Timeline,
} from '../shape/index.ts';
import { nameOf } from './board.ts';

type Data = InstanceOf<typeof InspectorShape>;

const lineOf = ({ model }: Data) => model.entries;

const indexOf = (line: ReadonlyArray<Entry>, shown: Step | null) =>
  shown === null
    ? line.length - 1
    : shown === 'start'
      ? -1
      : line.findIndex(({ id }) => id === shown);

const tickOf = (entry: Entry, before?: Entry): Tick => {
  const said =
    entry.outcome === 'handled'
      ? entry.changed
        ? ''
        : ' · changed nothing'
      : entry.outcome === 'ignored'
        ? ' · no rule took it'
        : ' · its Instance was gone';
  return {
    id: entry.id,
    label: `${entry.tag} → ${nameOf(entry.to)}${said}`,
    tone:
      entry.outcome !== 'handled' || !entry.changed
        ? 'ignored'
        : before?.tag === entry.tag && before.to === entry.to
          ? 'again'
          : 'took',
  };
};

export const timelineOf = (data: Data): Timeline => {
  const { model } = data;
  const line = lineOf(data);
  const index = indexOf(line, model.shown);
  return {
    ticks: line.map((entry, i) => tickOf(entry, line[i - 1])),
    at: model.shown === null ? null : index,
    running: model.now?.running ?? true,
    place: model.place,
  };
};

export const stepAt = (data: Data, at: number | null): Step | null =>
  at === null ? null : at < 0 ? 'start' : (lineOf(data)[at]?.id ?? null);

export const nextOf = (data: Data): number | null => {
  const line = lineOf(data);
  const next = line[indexOf(line, data.model.shown) + 1];
  return next && next.id !== (data.model.now?.head ?? null) ? next.id : null;
};
