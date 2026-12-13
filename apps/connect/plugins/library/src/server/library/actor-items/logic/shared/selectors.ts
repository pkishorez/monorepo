import type { InstanceOf } from '@kestack/kabuki/types';
import type { ItemsShape } from './shape.ts';

type Items = InstanceOf<typeof ItemsShape>;

export const turnsOf = ({ model, state }: Items, id: string) => {
  const { downloads, finished } = model;
  return {
    download:
      state._tag === 'Open' && downloads.running.includes(id)
        ? {
            place: finished + 1,
            of: finished + downloads.running.length + downloads.waiting.length,
          }
        : null,
    read: model.reads.running.includes(id),
    trim: model.trims.running.includes(id),
  };
};

export const idle = ({ model }: Items) =>
  model.downloads.running.length +
    model.downloads.waiting.length +
    model.trims.running.length +
    model.trims.waiting.length ===
  0;
