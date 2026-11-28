import type { DataOf } from '@kestack/kabuki/types';
import type { ComputersShape } from './shape.ts';

type Data = DataOf<typeof ComputersShape>;

export const busyKey = (computer: string, plugin: string) =>
  `${computer}/${plugin}`;

export const isBusy = ({ model }: Data, computer: string, plugin: string) =>
  model.busy.includes(busyKey(computer, plugin));

export const choicesOf = ({ model }: Data, computer: string) =>
  model.choices[computer] ?? [];

export const secondsAgo = ({ model }: Data, lastSeen: number) =>
  Math.max(0, Math.round((model.at - lastSeen) / 1000));
