import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { Entry, KeeperShape } from './shared/index.js';

export const init: InitOf<typeof KeeperShape> = () => ({
  model: { online: false, files: [], clearing: [] },
  state: { _tag: 'Scanning' },
});

const without = (files: ReadonlyArray<Entry>, key: string) =>
  files.filter((each) => each.key !== key);

export const updates: UpdatesOf<typeof KeeperShape> = {
  Reached: ({ online }) => ({ model: { online } }),
  KeepAsked: ({ key }, { model }) =>
    model.files.some((each) => each.key === key)
      ? {}
      : {
          model: { files: [...model.files, { key, begun: { _tag: 'Asked' } }] },
        },
  DropAsked: ({ key }, { model }) => ({
    model: {
      files: without(model.files, key),
      clearing: model.clearing.includes(key)
        ? model.clearing
        : [...model.clearing, key],
    },
  }),
  Cleared: ({ key }, { model }) => ({
    model: { clearing: model.clearing.filter((each) => each !== key) },
  }),
};

export const scanning: UpdatesOf<typeof KeeperShape, 'Scanning'> = {
  Scanned: ({ found, left }, { model }) => {
    const known = (key: string) =>
      model.files.some((each) => each.key === key) ||
      model.clearing.includes(key);
    const files: ReadonlyArray<Entry> = [
      ...found
        .filter(({ key }) => !known(key))
        .map(({ key, title, size }) => ({
          key,
          begun: { _tag: 'Found' as const, title, size },
        })),
      ...left
        .filter(({ record }) => !known(record.key))
        .map(({ record, ready }) => ({
          key: record.key,
          begun: {
            _tag: 'Left' as const,
            record,
            resume: model.online || ready,
          },
        })),
    ];
    return {
      model: { files: [...files, ...model.files] },
      state: { _tag: 'Sweeping' },
    };
  },
};

export const sweeping: UpdatesOf<typeof KeeperShape, 'Sweeping'> = {
  Swept: () => ({ state: { _tag: 'Ready' } }),
};
