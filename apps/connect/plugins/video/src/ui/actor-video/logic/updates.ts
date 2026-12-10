import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import {
  add,
  close,
  dismiss,
  forget,
  keep,
  open,
  remember,
  remove,
  retry,
  save,
} from './commands.ts';
import {
  addingOf,
  canSaveOf,
  pickedOf,
  rowOf,
  type VideoShape,
} from './shared/index.ts';

export const init: InitOf<typeof VideoShape> = () => ({
  model: {
    draft: '',
    picked: null,
    problem: null,
    addDraft: null,
    addClosed: false,
    playing: null,
    src: null,
  },
});

type Data = InstanceOf<typeof VideoShape>;

const writableRow = (data: Data, id: string) => {
  const picked = pickedOf(data);
  const row = rowOf(data, id);
  return picked === null || row === null || !row.writable
    ? null
    : { place: picked.key, row };
};

const closing = (data: Data) =>
  data.model.src === null ? {} : { command: close({ src: data.model.src }) };

export const updates: UpdatesOf<typeof VideoShape> = {
  Drafted: ({ url }) => ({ model: { draft: url } }),
  SaveAsked: (_, data) => {
    const target = pickedOf(data);
    return target === null || !canSaveOf(data)
      ? {}
      : {
          model: { draft: '', problem: null },
          command: save({ place: target.key, url: data.model.draft.trim() }),
        };
  },
  Settled: ({ place }) => ({ model: { picked: place } }),
  Picked: ({ place }) => ({
    model: { picked: place, problem: null },
    command: remember({ place }),
  }),
  AddDrafted: ({ url }) => ({ model: { addDraft: url } }),
  AddConfirmed: (_, data) => {
    const adding = addingOf(data);
    if (adding === null || adding.target === null || adding.url.trim() === '')
      return {};
    return {
      model: {
        addClosed: true,
        problem: null,
        picked: adding.target.key,
      },
      command: add({ place: adding.target.key, url: adding.url.trim() }),
    };
  },
  AddDismissed: () => ({ model: { addClosed: true }, command: dismiss({}) }),
  Played: ({ id }, data) => {
    const picked = pickedOf(data);
    const row = rowOf(data, id);
    if (picked === null || row === null || !row.playable) return {};
    const opened = { model: { playing: id, src: null, problem: null } };
    return row.copy?.state === 'kept'
      ? { ...opened, command: open({ computer: picked.key, key: row.key }) }
      : opened;
  },
  Opened: ({ src, failed }, data) => {
    if (data.model.playing === null)
      return src === null ? {} : { command: close({ src }) };
    if (src !== null) return { model: { src } };
    const row = rowOf(data, data.model.playing);
    return row !== null && row.writable
      ? {}
      : {
          model: {
            playing: null,
            problem:
              failed === null
                ? null
                : 'This video isn’t kept on this device any more.',
          },
        };
  },
  PlayerClosed: (_, data) => ({
    model: { playing: null, src: null },
    ...closing(data),
  }),
  KeepAsked: ({ id }, data) => {
    const found = writableRow(data, id);
    if (
      found === null ||
      found.row.state !== 'ready' ||
      found.row.fileUrl === null ||
      found.row.copy !== null
    )
      return {};
    return {
      model: { problem: null },
      command: keep({
        computer: found.place,
        key: found.row.key,
        title: found.row.title ?? found.row.url,
        url: found.row.fileUrl,
      }),
    };
  },
  CopyRemoved: ({ id }, data) => {
    const picked = pickedOf(data);
    const row = rowOf(data, id);
    if (picked === null || row === null || row.copy === null) return {};
    const playingHere = data.model.playing === id && data.model.src !== null;
    return {
      model: playingHere ? { playing: null, src: null } : {},
      command: forget({
        computer: picked.key,
        key: row.key,
        src: playingHere ? data.model.src : null,
      }),
    };
  },
  RetryAsked: ({ id }, data) => {
    const found = writableRow(data, id);
    return found === null || found.row.state !== 'failed'
      ? {}
      : {
          model: { problem: null },
          command: retry({ place: found.place, id }),
        };
  },
  Removed: ({ id }, data) => {
    const found = writableRow(data, id);
    return found === null
      ? {}
      : {
          model: {
            problem: null,
            ...(data.model.playing === id ? { playing: null, src: null } : {}),
          },
          command: remove({ place: found.place, id, key: found.row.key }),
        };
  },
  Ended: ({ failed }) =>
    failed === null ? {} : { model: { problem: failed } },
};
